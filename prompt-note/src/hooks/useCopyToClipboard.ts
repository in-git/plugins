import { useCallback, useRef, useState } from 'react';
import { toast } from 'sonner';

export function useCopyToClipboard(resetDelay = 1800) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);

  const copyText = useCallback(
    async (text: string, id = 'default', toastMessage = '已复制提示词到剪贴板') => {
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(text);
        } else {
          const textarea = document.createElement('textarea');
          textarea.value = text;
          textarea.style.position = 'fixed';
          textarea.style.opacity = '0';
          document.body.appendChild(textarea);
          textarea.focus();
          textarea.select();
          document.execCommand('copy');
          document.body.removeChild(textarea);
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
      } catch {
        toast.error('复制失败，请手动选中文本复制');
        return false;
      }
    },
    [resetDelay]
  );

  return { copiedId, copyText };
}
