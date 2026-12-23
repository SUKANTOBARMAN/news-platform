export interface SidebarNavLink {
  to: string;
  label: string;
}

export interface SidebarNavGroup {
  id: string;
  label: string;
  links: SidebarNavLink[];
}