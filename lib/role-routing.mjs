export function getRoleHome(role) {
  if (role === "Admin") return "/";
  if (role === "Scanner") return "/scanner";
  return null;
}

export function canAccessRoute(role, pathname) {
  if (role === "Admin") {
    return pathname === "/" || pathname === "/manage-users" || pathname === "/scanner" || pathname === "/settings"
      || pathname === "/history"
      || pathname === "/email-logs"
      || pathname === "/attendees/duplicates"
      || /^\/events\/[^/]+\/raffle$/.test(pathname)
      || /^\/events\/[^/]+\/voting(?:\/(?:[^/]+\/)?leaderboard)?$/.test(pathname);
  }
  if (role === "Scanner") return pathname === "/scanner" || pathname === "/settings";
  return false;
}

export function getNavigationForRole(role) {
  if (role === "Admin") {
    return [
      { label: "Dashboard", href: "/" },
      { label: "History", href: "/history" },
      { label: "Email Logs", href: "/email-logs" },
      { label: "Duplicate Attendees", href: "/attendees/duplicates" },
      { label: "Check In & Scanner", href: "/scanner" },
    ];
  }
  if (role === "Scanner") return [{ label: "Check In & Scanner", href: "/scanner" }];
  return [];
}
