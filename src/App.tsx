import { useEffect, useState } from 'react';
import { Landing } from './landing/Landing';
import { Editor } from './editor/Editor';

type Route = { name: 'landing' } | { name: 'editor'; templateId: string | null };

function readRoute(): Route {
  const hash = window.location.hash.replace(/^#/, '');
  const [path, query = ''] = hash.split('?');
  if (path === '/editor') {
    const params = new URLSearchParams(query);
    const templateId = params.get('template');
    return { name: 'editor', templateId: templateId && /^[a-z0-9-]+$/i.test(templateId) ? templateId : null };
  }
  return { name: 'landing' };
}

export function App() {
  const [route, setRoute] = useState<Route>(readRoute);

  useEffect(() => {
    const onHashChange = () => setRoute(readRoute());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    if (route.name === 'editor') window.scrollTo(0, 0);
  }, [route.name]);

  if (route.name === 'editor') {
    return <Editor key={route.templateId ?? 'workspace'} templateId={route.templateId} />;
  }
  return <Landing />;
}
