// Keep the sidebar in step with the actual route, including style filters.
export function updateSidebarNavigation(root, route) {
  for (const link of root.querySelectorAll('.sidebar-links a')) {
    const href=link.getAttribute('href');
    if(!href?.startsWith('#/'))continue;
    const target=new URL(href.slice(1),route.origin);
    let active=target.pathname===route.pathname;
    if(target.searchParams.has('category'))active=active&&target.searchParams.get('category')===route.searchParams.get('category');
    if(target.pathname==='/create')active=active&&(target.searchParams.get('type')||'quiz')===(route.searchParams.get('type')||'quiz');
    link.classList.toggle('active',active);
    if(active)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');
  }
}
