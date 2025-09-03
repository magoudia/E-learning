import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './index.css'

const container = document.getElementById('root')!;
// En production, certains scripts/extensions peuvent injecter du contenu dans #root
// avant que React ne démarre, ce qui peut déclencher une erreur d'hydratation (#418).
// On s'assure que le conteneur est vide avant d'initialiser React.
if (container.hasChildNodes()) {
  container.innerHTML = '';
}

createRoot(container).render(<App />);
