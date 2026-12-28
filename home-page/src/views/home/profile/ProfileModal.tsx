import React from 'react';
import { AlertCircle, Loader2 } from 'lucide-react';
import brandIcon from '../../../../logo.webp';
import { AppModal } from '../../../components';
import { APP_MODAL_SIDEBAR_CLASS } from '../../../components/AppModal';
import { Button } from '../../../components/ui/button';
import { AuthPanel } from './AuthPanel';
import { CloudRecordsTab } from './CloudRecordsTab';
import { PROFILE_TABS, SubmittingOverlay } from './ProfileCommon';
import { ProfileDialogs } from './ProfileDialogs';
import { ProfileInfoTab } from './ProfileInfoTab';
import type { ProfileModalProps } from './types';
import { useProfileModal } from './useProfileModal';

export const ProfileModal: React.FC<ProfileModalProps> = (props) => {
  const {
    auth,
    sync,
    loading,
    submitting,
    loadingText,
    cancelSubmit,
    configBusy,
    activeTab,
    setActiveTab,
    handleClose,
    authPanel,
    infoTab,
    cloudTab,
    dialogs,
  } = useProfileModal(props);
  const { isOpen } = props;
  const { user } = auth;
  const submittingOverlay = submitting ? (
    <SubmittingOverlay loadingText={loadingText} onCancel={cancelSubmit} />
  ) : null;

  return (
    <>
      <AppModal
        isOpen={isOpen}
        onClose={handleClose}
        title="个人中心"
        header={
          <>
            <img src={brandIcon} alt="文龙办公主页 Logo" className="w-7 h-7 object-contain shrink-0" />
            <div className="min-w-0">
              <h2 className="text-base  tracking-tight truncate">个人中心</h2>
            </div>
          </>
        }
        size="sm"
        dialogClassName={
          user
            ? 'w-[min(92vw,720px)] h-[min(80vh,560px)] sm:max-w-none'
            : 'w-[min(92vw,760px)] h-[min(86vh,560px)] sm:max-w-none'
        }
        showHeader={!!user}
        showCloseTrigger={!!user && !submitting && !configBusy}
        sidebar={
          user ? (
            <aside className={APP_MODAL_SIDEBAR_CLASS}>
              {PROFILE_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs  transition-colors ${
                    activeTab === tab.id
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 dark:text-[var(--app-dark-muted)] hover:bg-black/5 dark:hover:bg-white/10'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              ))}
            </aside>
          ) : undefined
        }
        contentClassName="flex-1 overflow-y-auto desk-scroll p-6"
        body={
          user ? undefined : (
            <AuthPanel
              auth={auth}
              panel={authPanel}
              submittingOverlay={submittingOverlay}
              onClose={handleClose}
            />
          )
        }
      >
        {user && (
          <div className="relative space-y-4" aria-busy={submitting}>
            {submittingOverlay}
            {loading ? (
              <div className="flex justify-center py-8">
                <Loader2 className="w-5 h-5 animate-spin text-slate-400" />
              </div>
            ) : (
              <>
                {sync.status === 'error' && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-red-200/80 dark:border-red-500/25 bg-red-50/40 dark:bg-red-500/5 px-3 py-2 text-xs text-red-600 dark:text-red-400">
                    <span className="flex items-center gap-1.5 min-w-0">
                      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{sync.error || '同步失败'}</span>
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={submitting}
                      onClick={() => void sync.retry()}
                    >
                      重试
                    </Button>
                  </div>
                )}

                {activeTab === 'profile' ? (
                  <ProfileInfoTab
                    auth={auth}
                    sync={sync}
                    configBusy={configBusy}
                    panel={infoTab}
                  />
                ) : (
                  <CloudRecordsTab
                    auth={auth}
                    sync={sync}
                    configBusy={configBusy}
                    panel={cloudTab}
                  />
                )}
              </>
            )}
          </div>
        )}
      </AppModal>

      <ProfileDialogs dialogs={dialogs} />
    </>
  );
};
