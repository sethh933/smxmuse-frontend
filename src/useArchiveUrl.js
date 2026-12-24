import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";

// Covers client navigation and legacy links absent from the last static build.
export default function useArchiveUrl(path) {
  const { pathname, search, hash, state } = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    if (path && path !== pathname.replace(/\/$/, "")) {
      navigate({ pathname: path, search, hash }, { replace: true, state });
    }
  }, [path, pathname, search, hash, state, navigate]);
}
