import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export function Navbar() {
  const location = useLocation();
  const { user, openAuth, logout } = useAuth();

  const isExplore = location.pathname === '/';
  const isDiscover = location.pathname.startsWith('/discover');
  const isMine = location.pathname.startsWith('/myprompts');

  return (
    <header className="sticky top-0 z-40 w-full bg-white border-b border-black/[0.06]">
      <div className="page-container w-full h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand Wordmark */}
        <Link
          to="/"
          className="text-[19px] font-bold tracking-tight text-[#1D1D1F] whitespace-nowrap shrink-0 hover:opacity-80 transition-opacity"
        >
          文龙AI提示词便签
        </Link>

        {/* Zone 2: 分段胶囊导航 */}
        <nav className="flex items-center gap-0.5 rounded-full bg-[#F5F5F7] p-1 text-[16px] font-medium overflow-x-auto no-scrollbar">
          <Link
            to="/"
            className={`rounded-full px-4 py-1.5 whitespace-nowrap shrink-0 transition-all ${
              isExplore
                ? 'bg-white text-[#1D1D1F] shadow-[0_1px_4px_rgba(0,0,0,0.08)]'
                : 'text-[#9E9E9E] hover:text-[#1D1D1F]'
            }`}
          >
            首页
          </Link>

          <Link
            to="/discover"
            className={`rounded-full px-4 py-1.5 whitespace-nowrap shrink-0 transition-all ${
              isDiscover
                ? 'bg-white text-[#1D1D1F] shadow-[0_1px_4px_rgba(0,0,0,0.08)]'
                : 'text-[#9E9E9E] hover:text-[#1D1D1F]'
            }`}
          >
            发现广场
          </Link>

          <Link
            to="/myprompts"
            className={`rounded-full px-4 py-1.5 whitespace-nowrap shrink-0 transition-all ${
              isMine
                ? 'bg-white text-[#1D1D1F] shadow-[0_1px_4px_rgba(0,0,0,0.08)]'
                : 'text-[#9E9E9E] hover:text-[#1D1D1F]'
            }`}
          >
            我的提示词
          </Link>
        </nav>

        {/* Zone 3: 用户登录入口 */}
        <div className="flex shrink-0 items-center gap-2">
          {user ? (
            <>
              <span className="hidden max-w-[90px] truncate text-[14px] text-[#6E6E73] sm:inline">
                {user.username}
              </span>
              <button
                type="button"
                onClick={() => void logout()}
                className="rounded-full px-3 py-1.5 text-[14px] text-[#6E6E73] transition hover:bg-black/[0.05] hover:text-[#1D1D1F] cursor-pointer"
              >
                退出登录
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => openAuth('login', '/')}
                className="rounded-full px-3 py-1.5 text-[14px] font-medium text-[#1D1D1F] transition hover:bg-black/[0.05] cursor-pointer"
              >
                登录
              </button>
              <button
                type="button"
                onClick={() => openAuth('register', '/')}
                className="rounded-full bg-[#1D1D1F] px-3.5 py-1.5 text-[14px] font-medium text-white transition hover:bg-black cursor-pointer"
              >
                注册
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
