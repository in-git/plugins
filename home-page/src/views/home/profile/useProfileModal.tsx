import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { showToast } from '../../../components/Toast';
import { SubmittingOverlay } from './ProfileCommon';
import type { AuthMode, ProfileModalProps, ProfileTab } from './types';

export function useProfileModal({
  isOpen,
  auth,
  sync,
  bookmarks,
  browserBookmarkTree,
  onClose,
}: ProfileModalProps) {
  const {
    user,
    loading,
    submitting,
    providers,
    error,
    clearError,
    login,
    register,
    updateNickname,
    logout,
    startOAuth,
    cancelSubmit,
  } = auth;

  const [mode, setMode] = useState<AuthMode>('login');
  const [showPwd, setShowPwd] = useState(false);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [website, setWebsite] = useState('');
  const [nickname, setNickname] = useState('');
  const [confirmAction, setConfirmAction] = useState<'logout' | null>(null);
  const [configBusy, setConfigBusy] = useState(false);
  const [switchingVersionId, setSwitchingVersionId] = useState<string | null>(null);
  const [refreshingHistory, setRefreshingHistory] = useState(false);
  const [syncBookmarksOpen, setSyncBookmarksOpen] = useState(false);
  const [uploadBookmarksChecked, setUploadBookmarksChecked] = useState(false);
  const [activeTab, setActiveTab] = useState<ProfileTab>('profile');

  useEffect(() => {
    if (!isOpen) return;
    setMode('login');
    setShowPwd(false);
    setPassword('');
    setNickname(user?.username ?? '');
    setActiveTab('profile');
  }, [isOpen, user?.username]);

  useEffect(() => {
    if (!isOpen) {
      setConfirmAction(null);
      setConfigBusy(false);
      setSyncBookmarksOpen(false);
      setUploadBookmarksChecked(false);
    }
  }, [isOpen]);

  const handleClose = () => {
    if (submitting || configBusy) return;
    clearError();
    onClose();
  };

  const handleAuthSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting || website) return;
    const ok =
      mode === 'login'
        ? await login(email.trim(), password)
        : await register(username.trim(), email.trim(), password);
    if (ok) {
      setPassword('');
      showToast(mode === 'login' ? '登录成功' : '注册成功');
    }
  };

  const handleProfileSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting || !user) return;
    const ok = await updateNickname(nickname.trim());
    if (ok) showToast('昵称已更新');
  };

  const handleLogout = async () => {
    if (submitting) return;
    await logout();
    showToast('已退出登录');
    onClose();
  };

  const handleSelectVersion = async (versionId: string) => {
    if (switchingVersionId || versionId === sync.activeVersionId) return;
    setSwitchingVersionId(versionId);
    try {
      await sync.selectVersion(versionId);
    } finally {
      setSwitchingVersionId(null);
    }
  };

  const handleDeleteVersion = async (versionId: string) => {
    if (switchingVersionId) return;
    setSwitchingVersionId(versionId);
    try {
      await sync.deleteVersion(versionId);
      showToast('已删除记录');
    } finally {
      setSwitchingVersionId(null);
    }
  };

  const handleRefreshHistory = async () => {
    if (refreshingHistory) return;
    setRefreshingHistory(true);
    try {
      const ok = await sync.refreshHistory();
      if (!ok) showToast('刷新记录失败');
    } finally {
      setRefreshingHistory(false);
    }
  };

  const handleUpload = () => {
    if (configBusy) return;
    setUploadBookmarksChecked(false);
    setSyncBookmarksOpen(true);
  };

  const handleConfirmConfig = async () => {
    if (confirmAction !== 'logout' || configBusy) return;
    setConfirmAction(null);
    await handleLogout();
  };

  const handleConfirmSyncBookmarks = async () => {
    if (configBusy) return;
    const withBookmarks = uploadBookmarksChecked;
    setSyncBookmarksOpen(false);
    setUploadBookmarksChecked(false);
    setConfigBusy(true);
    const ok = withBookmarks
      ? await sync.syncBookmarks({ bookmarks, tree: browserBookmarkTree })
      : await sync.upload();
    setConfigBusy(false);
    showToast(ok ? (withBookmarks ? '收藏夹已同步到云端' : '已上传到云端') : '上传失败');
  };

  const loadingText = submitting
    ? user
      ? '保存中...'
      : mode === 'login'
        ? '登录中...'
        : '注册中...'
    : null;

  const syncPill =
    sync.status === 'syncing'
      ? { className: 'bg-blue-500/10 text-blue-600 dark:text-blue-400', label: '同步中' }
      : sync.status === 'synced'
        ? { className: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400', label: '已同步' }
        : sync.status === 'error'
          ? { className: 'bg-red-500/10 text-red-600 dark:text-red-400', label: '同步失败' }
          : null;

  const submittingOverlay = submitting ? (
    <SubmittingOverlay loadingText={loadingText} onCancel={cancelSubmit} />
  ) : null;

  return {
    auth,
    sync,
    loading,
    submitting,
    error,
    providers,
    clearError,
    startOAuth,
    cancelSubmit,
    configBusy,
    activeTab,
    setActiveTab,
    handleClose,
    submittingOverlay,
    authPanel: {
      mode,
      setMode,
      showPwd,
      setShowPwd,
      username,
      setUsername,
      email,
      setEmail,
      password,
      setPassword,
      website,
      setWebsite,
      handleAuthSubmit,
    },
    infoTab: {
      nickname,
      setNickname,
      syncPill,
      handleProfileSubmit,
      setConfirmAction,
    },
    cloudTab: {
      switchingVersionId,
      refreshingHistory,
      handleUpload,
      handleSelectVersion,
      handleDeleteVersion,
      handleRefreshHistory,
    },
    dialogs: {
      confirmAction,
      setConfirmAction,
      configBusy,
      handleConfirmConfig,
      syncBookmarksOpen,
      setSyncBookmarksOpen,
      uploadBookmarksChecked,
      setUploadBookmarksChecked,
      handleConfirmSyncBookmarks,
    },
  };
}

export type ProfileModalController = ReturnType<typeof useProfileModal>;
