import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export function Navbar() {
  const location = useLocation();
  const { user, openAuth, logout } = useAuth();

  const isExplore = location.pathname === '/';
  const isMine = location.pathname.startsWith('/myprompts');

  return (
    <header className="sticky top-0 z-40 w-full backdrop-blur-2xl bg-[#F5F5F7]/85 border-b border-black/[0.06]">
      <div className="page-container w-full h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand Wordmark */}
        <Link
          to="/"
          className="text-[19px] font-bold tracking-tight text-[#1D1D1F] whitespace-nowrap shrink-0 hover:opacity-80 transition-opacity"
        >
          文龙AI提示词便签
        </Link>

        {/* Zone 2: Navigation Links */}
        <nav className="flex items-center gap-6 sm:gap-8 text-[20px] font-medium">
          <Link
            to="/"
            className={`relative py-1 whitespace-nowrap shrink-0 transition-colors ${
              isExplore ? 'text-[#1D1D1F]' : 'text-[#6E6E73] hover:text-[#1D1D1F]'
            }`}
          >
            发现广场
            {isExplore && (
              <span className="absolute left-0 right-0 -bottom-0.5 h-[2px] rounded-full bg-[#1D1D1F]" />
            )}
          </Link>

          <Link
            to="/myprompts"
            className={`relative py-1 whitespace-nowrap shrink-0 transition-colors ${
              isMine ? 'text-[#1D1D1F]' : 'text-[#6E6E73] hover:text-[#1D1D1F]'
            }`}
          >
            我的提示词
            {isMine && (
              <span className="absolute left-0 right-0 -bottom-0.5 h-[2px] rounded-full bg-[#1D1D1F]" />
            )}
          </Link>
        </nav>

        {/* Zone 3: 用户登录入口 */}
        <div className="flex shrink-0 items-center gap-2">
          {user ? (
            <>
              <span className="hidden max-w-[90px] truncate text-[12px] text-[#6E6E73] sm:inline">
                {user.username}
              </span>
              <button
                type="button"
                onClick={() => void logout()}
                className="rounded-full px-3 py-1.5 text-[12px] text-[#6E6E73] transition hover:bg-black/[0.05] hover:text-[#1D1D1F] cursor-pointer"
              >
                退出登录
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => openAuth('login', '/myprompts')}
                className="rounded-full px-3 py-1.5 text-[12px] font-medium text-[#1D1D1F] transition hover:bg-black/[0.05] cursor-pointer"
              >
                登录
              </button>
              <button
                type="button"
                onClick={() => openAuth('register', '/myprompts')}
                className="rounded-full bg-[#1D1D1F] px-3.5 py-1.5 text-[12px] font-medium text-white transition hover:bg-black cursor-pointer"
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
