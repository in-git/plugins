import {
  AppWindow,
  Check,
  ChevronRight,
  CircleHelp,
  Download,
  Folder,
  History,
  Image as ImageIcon,
  Info,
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

export function FolderIcon({ className }) {
  return <Folder className={className} fill="#FFD56B" color="#F0B43C" strokeWidth={1.5} aria-hidden="true" />;
}

export function PlusIcon({ className }) {
  return <Plus className={className} strokeWidth={1.5} aria-hidden="true" />;
}

export function CheckIcon({ className }) {
  return <Check className={className} strokeWidth={1.6} aria-hidden="true" />;
}

export function RefreshIcon({ className }) {
  return <RefreshCw className={className} strokeWidth={1.5} aria-hidden="true" />;
}
