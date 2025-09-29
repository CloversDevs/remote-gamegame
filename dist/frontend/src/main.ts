// src/main.ts
import './views/views';
import { getViewByName, setOnShowView } from './views/viewRegistry';

// The root where the editor will render
const app = document.getElementById('app')!;

// Load the view and render it directly into #app
function loadView(viewName:string) {
  const view = getViewByName(viewName);

  if (!view) {
    app.textContent = `View ${view} not found.`;
    return;
  }

  // Update document title
  document.title = `App: ${view.label}`;

  // Clear any existing DOM and mount the view
  app.innerHTML = '';
  view.render(app);
}

function boot()
{
  setOnShowView(loadView);
  loadView('menu');
}

boot();