import { useEffect } from 'react';
import { useApp } from './store/store';
import { ensureCurrent } from './store/actions';
import { useRoute } from './hooks/useRoute';
import { useCloudStatus } from './store/cloudSync';
import { useThemeSync } from './design/theme';
import { TabBar } from './components/TabBar';
import { Onboarding } from './pages/Onboarding';
import { Home } from './pages/Home';
import { Training } from './pages/Training';
import { Session } from './pages/Session';
import { Nutrition } from './pages/Nutrition';
import { Body } from './pages/Body';
import { Progress } from './pages/Progress';
import { Coach } from './pages/Coach';
import { Sources } from './pages/Sources';
import { Settings } from './pages/Settings';
import { Mma } from './pages/Mma';
import { Mobility } from './pages/Mobility';
import { Anatomy } from './pages/Anatomy';
import { DesignSystem } from './pages/DesignSystem';
import { Challenge } from './pages/Challenge';
import { ConfirmHost } from './design/components';

export function App() {
  const user = useApp((s) => s.user);
  const { route, param } = useRoute();
  const cloud = useCloudStatus();
  useThemeSync();

  // Mise à jour du programme / des repas au lancement et au retour dans l'app (changement de jour/semaine).
  useEffect(() => {
    ensureCurrent();
    const onVisible = () => document.visibilityState === 'visible' && ensureCurrent();
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [user?.id]);

  if (!user && cloud === 'checking')
    return (
      <div className="app" style={{ display: 'grid', placeItems: 'center', minHeight: '100dvh' }}>
        <div style={{ textAlign: 'center' }}>
          <div className="title-md">Chargement de ton profil…</div>
          <div className="small muted" style={{ marginTop: 6 }}>Récupération de ta sauvegarde</div>
        </div>
      </div>
    );
  if (!user) return <div className="app"><Onboarding /></div>;

  const page = (() => {
    switch (route) {
      case 'training':
        return <Training />;
      case 'anatomy':
        return <Anatomy />;
      case 'mobility':
        return <Mobility />;
      case 'mma':
        return <Mma />;
      case 'session':
        return <Session />;
      case 'nutrition':
        return <Nutrition key="n" />;
      case 'nutrition-pantry':
        return <Nutrition key="np" initialTab="pantry" />;
      case 'nutrition-shopping':
        return <Nutrition key="ns" initialTab="shopping" />;
      case 'body':
        return <Body />;
      case 'progress':
        return <Progress />;
      case 'coach':
        return <Coach />;
      case 'sources':
        return <Sources />;
      case 'settings':
        return <Settings />;
      case 'design':
        return <DesignSystem />;
      case 'challenge':
        return <Challenge />;
      default:
        return <Home />;
    }
  })();

  return (
    <div className="app">
      <div key={`${route}/${param ?? ''}`}>{page}</div>
      {route !== 'session' && <TabBar route={route} />}
      <ConfirmHost />
    </div>
  );
}
