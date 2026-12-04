import { useCallback, useRef, useState } from "react";
import * as DocumentPicker from "expo-document-picker";
import { supabase } from "../lib/supabase";
import { useI18n } from "../i18n/useI18n";
import { useSeekerProfile } from "./useSeekerProfile";
import { errorText } from "../lib/userError";
import {
  CV_FORMAT_LABEL, CV_MIME_TYPES, MAX_CV_BYTES, abortError, cvExtensionFor, removeCv,
  uploadCvWithProgress, type CvExtension,
} from "./storage";

export type CvUploadStatus = "idle" | "uploading" | "success" | "error";

// Drives the four CV states the audit asked for (idle → uploading x% → success
// → error+retry) from one place, so apply / edit-profile / onboarding behave
// identically. `hasCv` reflects a CV already stored on the profile; the status
// machine only tracks the active operation.
export function useCvUpload() {
  const { t } = useI18n();
  const { uid, data, invalidate } = useSeekerProfile();
  const hasCv = !!data?.seeker?.cv_url;

  const [status, setStatus] = useState<CvUploadStatus>("idle");
  const [pct, setPct] = useState(0);
  const [fileName, setFileName] = useState<string>();
  const [fileSize, setFileSize] = useState<number>();
  const [errorMessage, setErrorMessage] = useState<string>();
  const abortRef = useRef<AbortController | null>(null);
  const lastUriRef = useRef<string | null>(null);

  const extRef = useRef<CvExtension>("pdf");

  const upload = useCallback(
    async (uri: string, name: string, size: number) => {
      if (!uid) return;
      lastUriRef.current = uri;
      setFileName(name);
      setFileSize(size);
      setErrorMessage(undefined);
      setPct(0);
      setStatus("uploading");
      const controller = new AbortController();
      abortRef.current = controller;
      try {
        const path = await uploadCvWithProgress(uid, uri, {
          signal: controller.signal,
          onProgress: setPct,
          ext: extRef.current,
        });
        const { error } = await supabase
          .from("job_seeker_profiles")
          .update({ cv_url: path })
          .eq("profile_id", uid);
        if (error) throw error;
        // The name and date the profile's CV card shows. Separate from the
        // write above, so a database without these columns yet still saves the CV.
        await supabase
          .from("job_seeker_profiles")
          .update({ cv_file_name: name.slice(0, 200), cv_uploaded_at: new Date().toISOString() })
          .eq("profile_id", uid);
        invalidate();
        setPct(1);
        setStatus("success");
      } catch (e: any) {
        if (e?.name === "AbortError") {
          setStatus("idle");
          return;
        }
        setErrorMessage(errorText(e, t));
        setStatus("error");
      } finally {
        abortRef.current = null;
      }
    },
    [uid, invalidate, t],
  );

  const pick = useCallback(async () => {
    // Word documents are accepted now — a Gulf candidate with a .docx CV could
    // not attach one at all before, and "Only PDF files are allowed" was the
    // whole explanation they got.
    const r = await DocumentPicker.getDocumentAsync({
      type: [...CV_MIME_TYPES],
      copyToCacheDirectory: true,
    });
    if (r.canceled) return;
    const file = r.assets[0];
    // Validate BEFORE any upload starts. Some Android providers report an empty
    // or generic mime type, so the filename is checked first.
    const ext = cvExtensionFor(file.name, file.mimeType);
    if (!ext) {
      setFileName(file.name);
      setErrorMessage(
        t("{name} isn't a supported CV format. Attach a {formats} file.", {
          name: file.name ?? t("That file"),
          formats: t(CV_FORMAT_LABEL),
        }),
      );
      setStatus("error");
      return;
    }
    if ((file.size ?? 0) > MAX_CV_BYTES) {
      setFileName(file.name);
      setErrorMessage(
        t("That CV is {size} MB. The limit is 10 MB.", {
          size: ((file.size ?? 0) / (1024 * 1024)).toFixed(1),
        }),
      );
      setStatus("error");
      return;
    }
    extRef.current = ext;
    await upload(file.uri, file.name ?? `cv.${ext}`, file.size ?? 0);
  }, [upload, t]);

  const cancel = useCallback(() => {
    abortRef.current?.abort(abortError());
  }, []);

  const retry = useCallback(() => {
    if (lastUriRef.current) upload(lastUriRef.current, fileName ?? `cv.${extRef.current}`, fileSize ?? 0);
    else pick();
  }, [upload, pick, fileName, fileSize]);

  const remove = useCallback(async () => {
    if (!uid) return;
    try {
      await removeCv(uid);
      await supabase.from("job_seeker_profiles").update({ cv_url: null }).eq("profile_id", uid);
      await supabase.from("job_seeker_profiles").update({ cv_file_name: null, cv_uploaded_at: null }).eq("profile_id", uid);
      invalidate();
      setStatus("idle");
      setFileName(undefined);
      setFileSize(undefined);
    } catch (e: any) {
      setErrorMessage(errorText(e, t));
      setStatus("error");
    }
  }, [uid, invalidate, t]);

  return {
    status,
    pct,
    fileName,
    fileSize,
    errorMessage,
    hasCv,
    isUploading: status === "uploading",
    pick,
    cancel,
    retry,
    remove,
  };
}
