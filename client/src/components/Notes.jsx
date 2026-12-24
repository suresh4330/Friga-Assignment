import { addNote } from '../api/endpoints.js';
import { whenLabel } from '../helpers/time.js';
import { useForm } from '../helpers/useForm.js';
import Avatar from './Avatar.jsx';
import FieldError from './FieldError.jsx';
import FormMessage from './FormMessage.jsx';

// Notes, newest first. Handing over the lead shows here too, because it isn't on the timeline.
export default function Notes({ incident, onChanged, onAlreadyResolved }) {
  const resolved = incident.status === 'resolved';
  const entries = incident.timeline.filter((entry) => entry.kind === 'note' || entry.kind === 'lead').reverse();

  const form = useForm({ text: '' }, async ({ text }) => {
    try {
      onChanged(await addNote(incident.id, text));
      form.clear('text', text);
    } catch (error) {
      if (error.code !== 'already_resolved') throw error;
      onAlreadyResolved();
    }
  });
  const text = form.field('text');

  return (
    <section aria-labelledby="notes-title">
      <h2 id="notes-title" className="section-title">
        Notes
      </h2>
      <div className="card notes">
        {!resolved && (
          <form ref={form.formRef} onSubmit={form.submit} noValidate>
            <div className="note-form">
              <input
                className="input"
                aria-label="Add a note"
                placeholder="Add a note"
                maxLength={1000}
                value={text.value}
                onChange={(event) => text.onChange(event.target.value)}
                aria-invalid={Boolean(text.error)}
                aria-describedby={text.error ? 'note-error' : undefined}
              />
              <button type="submit" className="button" disabled={form.saving}>
                Add
              </button>
            </div>
            <FieldError id="note-error">{text.error}</FieldError>
            <FormMessage>{form.failure?.message}</FormMessage>
          </form>
        )}
        {entries.length === 0 && (
          <p className="quiet">
            {resolved ? 'No notes were added.' : 'No notes yet. Say what you see, so others don’t check it twice.'}
          </p>
        )}
        <ul>
          {entries.map((entry) => (
            <li key={entry.at} className="note">
              <Avatar name={entry.by.name} />
              <div>
                <strong>{entry.by.name}</strong> {entry.kind === 'lead' && entry.text}{' '}
                <time className="quiet small" dateTime={entry.at}>
                  {whenLabel(entry.at)}
                </time>
                {entry.kind === 'note' && <p>{entry.text}</p>}
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
