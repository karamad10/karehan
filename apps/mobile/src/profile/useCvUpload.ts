import { useCallback, useRef, useState } from "react";
import * as DocumentPicker from "expo-document-picker";
import { supabase } from "../lib/supabase";
import { useI18n } from "../i18n/useI18n";
import { useSeekerProfile } from "./useSeekerProfile";
import { MAX_CV_BYTES, abortError, removeCv, uploadCvWithProgress } from "./storage";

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
        });
        const { error } = await supabase
          .from("job_seeker_profiles")
          .update({ cv_url: path })
          .eq("profile_id", uid);
        if (error) throw error;
        invalidate();
        setPct(1);
        setStatus("success");
      } catch (e: any) {
        if (e?.name === "AbortError") {
          setStatus("idle");
          return;
        }
        setErrorMessage(e?.message ?? t("Please try again."));
        setStatus("error");
      } finally {
        abortRef.current = null;
      }
    },
    [uid, invalidate, t],
  );

  const pick = useCallback(async () => {
    const r = await DocumentPicker.getDocumentAsync({ type: "application/pdf", copyToCacheDirectory: true });
    if (r.canceled) return;
    const file = r.assets[0];
    // Validate BEFORE any upload starts.
    const isPdf = file.mimeType === "application/pdf" || file.name?.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      setErrorMessage(t("Only PDF files are allowed."));
      setStatus("error");
      return;
    }
    if ((file.size ?? 0) > MAX_CV_BYTES) {
      setErrorMessage(t("CV must be 10 MB or smaller."));
      setStatus("error");
      return;
    }
    await upload(file.uri, file.name ?? "cv.pdf", file.size ?? 0);
  }, [upload, t]);

  const cancel = useCallback(() => {
    abortRef.current?.abort(abortError());
  }, []);

  const retry = useCallback(() => {
    if (lastUriRef.current) upload(lastUriRef.current, fileName ?? "cv.pdf", fileSize ?? 0);
    else pick();
  }, [upload, pick, fileName, fileSize]);

  const remove = useCallback(async () => {
    if (!uid) return;
    try {
      await removeCv(uid);
      await supabase.from("job_seeker_profiles").update({ cv_url: null }).eq("profile_id", uid);
      invalidate();
      setStatus("idle");
      setFileName(undefined);
      setFileSize(undefined);
    } catch (e: any) {
      setErrorMessage(e?.message ?? t("Please try again."));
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
