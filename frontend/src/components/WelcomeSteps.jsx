import { useState } from 'react';
import { useToast } from '../helpers/toast.js';
import Icon from './Icon.jsx';
import LogChangeDialog from './LogChangeDialog.jsx';
import ServiceDialog from './ServiceDialog.jsx';

const steps = [
  { title: 'Add a service', text: 'Something your team runs, like Room Search.', button: 'Add service' },
  { title: 'Connect a second one', text: 'Say which service it depends on.', button: 'Add service' },
  { title: 'Log a change', text: 'A deploy, a config change or a migration.', button: 'Log a change' },
];

// Shown until the workspace has two connected services and one change.
// `step` is the step to do next. See helpers/setupSteps.js.
export default function WelcomeSteps({ step, services, onServiceAdded, onChangeLogged }) {
  const showToast = useToast();
  const [open, setOpen] = useState(false);

  return (
    <>
      <ol className="card welcome-steps">
        {steps.map(({ title, text, button }, index) => {
          const number = index + 1;
          const state = number < step ? 'done' : number === step ? 'next' : 'later';
          return (
            <li key={title} className={`welcome-step welcome-step-${state}`}>
              <span className="step-number">
                {state === 'done' ? <Icon name="resolved" /> : number}
                {state === 'done' && <span className="visually-hidden">Done</span>}
              </span>
              <h2>{title}</h2>
              <p className="quiet">{text}</p>
              {state === 'next' && (
                <button type="button" className="button button-primary" onClick={() => setOpen(true)}>
                  {button}
                </button>
              )}
            </li>
          );
        })}
      </ol>

      {open && step < 3 && (
        <ServiceDialog
          dependsOnIds={services.slice(0, 1).map((service) => service.id)}
          onClose={() => setOpen(false)}
          onSaved={(service) => {
            setOpen(false);
            showToast(`${service.name} added`);
            onServiceAdded();
          }}
        />
      )}
      {open && step === 3 && (
        <LogChangeDialog
          onClose={() => setOpen(false)}
          onLogged={() => {
            setOpen(false);
            showToast('Change logged');
            onChangeLogged();
          }}
        />
      )}
    </>
  );
}
