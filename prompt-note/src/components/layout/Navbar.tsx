import { Link, useLocation } from 'react-router-dom';

export function Navbar() {
  const location = useLocation();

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
          Prompt Note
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

        {/* Zone 3: 预留占位，保持导航居中平衡 */}
        <div className="shrink-0 w-[76px] hidden sm:block" />
      </div>
    </header>
  );
}
