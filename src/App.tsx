import { Switch, Match } from 'solid-js';
import { createRoute } from './lib/router';
import Menu from './screens/Menu';
import RoutineHome from './screens/RoutineHome';
import Assessment from './screens/Assessment';
import Session from './screens/Session';
import Schedule from './screens/Schedule';
import CreateRoutine from './screens/CreateRoutine';
import Catalog from './screens/Catalog';
import Progress from './screens/Progress';

export default function App() {
  const route = createRoute();
  return (
    <main class="app">
      <Switch fallback={<Menu />}>
        <Match when={route().length === 0}><Menu /></Match>
        <Match when={route()[0] === 'r' && route().length === 2}>
          <RoutineHome id={route()[1]} />
        </Match>
        <Match when={route()[0] === 'r' && route()[2] === 'assess'}>
          <Assessment id={route()[1]} />
        </Match>
        <Match when={route()[0] === 'r' && route()[2] === 'session'}>
          <Session id={route()[1]} day={route()[3] ?? 'today'} />
        </Match>
        <Match when={route()[0] === 'catalog'}>
          <Catalog />
        </Match>
        <Match when={route()[0] === 'create'}>
          <CreateRoutine />
        </Match>
        <Match when={route()[0] === 'r' && route()[2] === 'progress'}>
          <Progress id={route()[1]} />
        </Match>
        <Match when={route()[0] === 'r' && route()[2] === 'schedule'}>
          <Schedule id={route()[1]} />
        </Match>
      </Switch>
    </main>
  );
}
