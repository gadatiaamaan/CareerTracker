import { demoAi } from './ai';
import { createDemoServer, type DemoStore } from './server';

const KEY = 'mycareertrack-demo';

/** Changes last until the visitor closes the tab. Private browsing may refuse storage; the demo still works then. */
const tabStore: DemoStore = {
  load: () => sessionStorage.getItem(KEY),
  save: (data) => {
    try { sessionStorage.setItem(KEY, data); } catch { /* keep going without saving */ }
  },
};

export const handleDemoRequest = createDemoServer(tabStore, demoAi);
