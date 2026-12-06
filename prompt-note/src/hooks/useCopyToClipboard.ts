import { useCallback, useRef, useState } from 'react';
import { toast } from 'sonner';

export function useCopyToClipboard(resetDelay = 1800) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  const copyText = useCallback(
    async (text: string, id = 'default', toastMessage = '已复制提示词到剪贴板') => {
      let success = false;

      if (navigator.clipboard && window.isSecureContext) {
        try {
          await navigator.clipboard.writeText(text);
          success = true;
        } catch {
          success = false;
        }
      }

      if (!success) {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        try {
          textarea.focus();
          textarea.select();
          success = document.execCommand('copy');
        } catch {
          success = false;
        } finally {
          document.body.removeChild(textarea);
        }
      }

      if (!success) {
        toast.error('复制失败，请手动选中文本复制');
        return false;
      }

      setCopiedId(id);
      toast.success(toastMessage);

      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => {
        setCopiedId(null);
      }, resetDelay);

      return true;
    },
    [resetDelay]
  );

  return { copiedId, copyText };
}
