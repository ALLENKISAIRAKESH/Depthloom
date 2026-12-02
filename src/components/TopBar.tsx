export function TopBar() {
  return (
    <header className="topbar">
      <a className="brand" href="#top" aria-label="Depthloom home">
        <svg
          className="brand-svg"
          viewBox="0 0 256 256"
          width="28"
          height="28"
          aria-hidden="true"
        >
          <rect width="256" height="256" rx="44" fill="#101416" stroke="#283634" strokeWidth="8" />
          <g fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth="14">
            <path d="M52 82 128 38 204 82 128 126Z" stroke="#D7F7E8" />
            <path d="M52 126 128 170 204 126" stroke="#77E5B5" />
            <path d="M52 170 128 214 204 170" stroke="#4BBEAA" />
            <path d="M52 82v88m76-132v176m76-132v88" stroke="#D7F7E8" opacity=".65" />
          </g>
        </svg>
        <span>
          depthloom<span className="brand-dot">.</span>
        </span>
      </a>
      <div className="topbar-right">
        <span className="local-badge">
          <span className="status-dot" aria-hidden="true" />
          LOCAL PROCESSING
        </span>
        <a
          className="github-link"
          href="https://github.com/ALLENKISAIRAKESH/Depthloom"
          target="_blank"
          rel="noreferrer"
        >
          GitHub ↗
        </a>
      </div>
    </header>
  );
}
