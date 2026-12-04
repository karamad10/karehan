import { View } from "react-native";
import { useTheme } from "../theme/useTheme";
import { useI18n } from "../i18n/useI18n";
import type { useCvUpload } from "../profile/useCvUpload";
import { Text } from "./Text";
import { Button } from "./Button";
import { Icon } from "./Icon";

function formatSize(bytes?: number): string {
  if (!bytes) return "";
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) return `${mb.toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

// Presentational CV field for the four upload states. State + actions come from
// useCvUpload() so the caller can also read `cv.isUploading` (e.g. to block form
// submission while a CV is in flight).
export function CvUploadField({
  cv,
  attachedNote = "The CV on your profile.",
}: {
  cv: ReturnType<typeof useCvUpload>;
  /** Shown under an attached CV whose file name is not known. Apply says it goes with the application. */
  attachedNote?: string;
}) {
  const t = useTheme();
  const { t: tr, isRTL } = useI18n();
  const { status, pct, fileName, fileSize, errorMessage, hasCv } = cv;

  const showAttached = status === "success" || (status === "idle" && hasCv);
  const isError = status === "error";
  const tone = isError ? t.color.danger : showAttached ? t.color.success : t.color.line;

  return (
    <View
      style={{
        backgroundColor: isError ? t.color.dangerTint : showAttached ? t.color.successTint : t.color.surface2,
        borderWidth: 1,
        borderColor: tone,
        borderRadius: t.radius.lg,
        padding: t.spacing.md,
        gap: 12,
      }}
    >
      <View style={{ flexDirection: isRTL ? "row-reverse" : "row", alignItems: "center", gap: 12 }}>
        <View
          style={{
            width: 42,
            height: 42,
            borderRadius: t.radius.md,
            backgroundColor: showAttached ? t.color.success : isError ? t.color.danger : t.color.primaryTint,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <Icon
            name={showAttached ? "verified" : isError ? "close" : "doc"}
            size={t.icon.md}
            color={showAttached || isError ? t.color.onPrimary : t.color.primary}
          />
        </View>
        <View style={{ flex: 1, alignItems: isRTL ? "flex-end" : "flex-start" }}>
          <Text raw style={{ fontFamily: t.font.family.uiBold, color: t.color.ink }}>
            {status === "uploading"
              ? tr("Uploading…")
              : isError
                ? tr("Upload failed")
                : showAttached
                  ? tr("CV attached")
                  : tr("Attach your CV")}
          </Text>
          <Text raw style={{ color: t.color.muted, fontSize: t.font.size.meta }}>
            {status === "uploading"
              ? `${fileName ?? ""} · ${Math.round(pct * 100)}%`
              : isError
                ? errorMessage ?? tr("Please try again.")
                : showAttached
                  ? fileName
                    ? `${fileName}${fileSize ? ` · ${formatSize(fileSize)}` : ""}`
                    : tr(attachedNote)
                  : tr("PDF, DOC or DOCX, up to 10 MB. Optional but recommended.")}
          </Text>
        </View>
      </View>

      {status === "uploading" ? (
        <View style={{ height: 6, borderRadius: 3, backgroundColor: t.color.line, overflow: "hidden" }}>
          <View style={{ width: `${Math.max(3, Math.round(pct * 100))}%`, height: "100%", backgroundColor: t.color.primary }} />
        </View>
      ) : null}

      <View style={{ flexDirection: isRTL ? "row-reverse" : "row", gap: t.spacing.sm }}>
        {status === "uploading" ? (
          <Button label="Cancel" variant="secondary" size="sm" onPress={cv.cancel} />
        ) : isError ? (
          <Button label="Retry" size="sm" onPress={cv.retry} />
        ) : showAttached ? (
          <>
            <Button label="Replace" variant="secondary" size="sm" onPress={cv.pick} />
            <Button label="Remove" variant="ghost" size="sm" onPress={cv.remove} />
          </>
        ) : (
          <Button label="Upload CV" variant="secondary" size="sm" onPress={cv.pick} />
        )}
      </View>
    </View>
  );
}
