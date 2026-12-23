import {
  AppWindow,
  Check,
  ChevronRight,
  CircleHelp,
  Download,
  Folder,
  FolderOpen,
  History,
  Image as ImageIcon,
  Info,
  Pencil,
  Plus,
  RefreshCw,
  Settings,
  Trash2,
  X
} from 'lucide-react';

export function ModeIcon({ mode, className }) {
  const Icon = mode === 'local' ? Folder : AppWindow;
  return <Icon className={className} strokeWidth={1.6} aria-hidden="true" />;
}

export function ActionIcon({ action, className }) {
  const icons = { history: History, help: CircleHelp, info: Info };
  const Icon = icons[action] || Info;
  return <Icon className={className} strokeWidth={1.5} aria-hidden="true" />;
}

export function ChevronIcon({ className }) {
  return <ChevronRight className={className} strokeWidth={1.5} aria-hidden="true" />;
}

export function CloseIcon({ className }) {
  return <X className={className} strokeWidth={1.6} aria-hidden="true" />;
}

export function SettingsIcon({ className }) {
  return <Settings className={className} strokeWidth={1.5} aria-hidden="true" />;
}

export function DownloadIcon({ className }) {
  return <Download className={className} strokeWidth={1.5} aria-hidden="true" />;
}

export function TrashIcon({ className }) {
  return <Trash2 className={className} strokeWidth={1.5} aria-hidden="true" />;
}

export function ImagePlaceholderIcon({ className }) {
  return <ImageIcon className={className} strokeWidth={1.4} aria-hidden="true" />;
}

export function FolderIcon({ className, open }) {
  const Icon = open ? FolderOpen : Folder;
  return <Icon className={className} fill="#FFD56B" color="#F0B43C" strokeWidth={1.5} aria-hidden="true" />;
}

export function PlusIcon({ className }) {
  return <Plus className={className} strokeWidth={1.5} aria-hidden="true" />;
}

export function PencilIcon({ className }) {
  return <Pencil className={className} strokeWidth={1.5} aria-hidden="true" />;
}

export function SaveAsIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3.5 4.5h9l2.5 2.5v8.5a1 1 0 0 1-1 1h-10a1 1 0 0 1-1-1v-10a1 1 0 0 1 1-1Z" />
      <path d="M6.5 4.5v4h5v-4M6.5 16.5v-4.5h5v4.5" />
    </svg>
  );
}

export function QrCodeIcon({ className }) {
  return (
    <svg className={className} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2.8" y="2.8" width="5.2" height="5.2" rx="1" />
      <rect x="12" y="2.8" width="5.2" height="5.2" rx="1" />
      <rect x="2.8" y="12" width="5.2" height="5.2" rx="1" />
      <path d="M12.5 12.5h1.8v1.8h-1.8zM16.6 12.5h.7M12.5 16.6h.7M16.6 16.6h.7" />
    </svg>
  );
}

export function CheckIcon({ className }) {
  return <Check className={className} strokeWidth={1.6} aria-hidden="true" />;
}

export function RefreshIcon({ className }) {
  return <RefreshCw className={className} strokeWidth={1.5} aria-hidden="true" />;
}
