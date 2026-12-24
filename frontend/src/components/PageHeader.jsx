import { usePageTitle } from '../helpers/usePageTitle.js';

// The page title with its buttons on the right.
export default function PageHeader({ title, text, children }) {
  usePageTitle(title);
  return (
    <header className="page-header">
      <div>
        <h1>{title}</h1>
        {text && <p className="quiet">{text}</p>}
      </div>
      {children && <div className="page-actions">{children}</div>}
    </header>
  );
}
