import { useNavigate } from "react-router-dom";
import { Dropdown, MenuItem } from "../../components/Dropdown.js";

export function CreateNewButton() {
  const navigate = useNavigate();
  return (
    <Dropdown
      className="w-full"
      panelClassName="w-full"
      trigger={() => (
        <span className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-primary-dark">
          + Create new
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6">
            <path d="m6 9 6 6 6-6" />
          </svg>
        </span>
      )}
    >
      <MenuItem onClick={() => navigate("/rentouts/new")}>New rentout</MenuItem>
      <MenuItem onClick={() => navigate("/quotations/new")}>New quotation</MenuItem>
    </Dropdown>
  );
}
