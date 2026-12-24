import { useState } from 'react';
import { listChanges, resolveIncident } from '../api/endpoints.js';
import { changeSummary } from '../helpers/labels.js';
import { when } from '../helpers/time.js';
import { useForm } from '../helpers/useForm.js';
import { useLoad } from '../helpers/useLoad.js';
import Dialog from './Dialog.jsx';
import DialogForm from './DialogForm.jsx';
import Option from './Option.jsx';
import OptionGroup from './OptionGroup.jsx';
import RankBadge from './RankBadge.jsx';
import SelectField from './SelectField.jsx';
import TextField from './TextField.jsx';

// `causeChangeId` is undefined until something is picked, and null for "Not caused by a change".
export default function ResolveDialog({ incident, suspects, onClose, onResolved, onAlreadyResolved, onNotAllowed }) {
  const [pickingAnother, setPickingAnother] = useState(false);
  const changes = useLoad(listChanges);

  const form = useForm({ causeChangeId: undefined, causeNote: '' }, async (cause) => {
    try {
      onResolved(await resolveIncident(incident.id, cause));
    } catch (error) {
      // Someone else was first. The page then shows what they picked.
      if (error.code === 'already_resolved') return onAlreadyResolved();
      // The lead was handed over meanwhile. The page then shows who leads now.
      if (error.code === 'not_allowed') onNotAllowed();
      throw error;
    }
  });
  const cause = form.field('causeChangeId');

  function pick(causeChangeId) {
    setPickingAnother(false);
    cause.onChange(causeChangeId);
  }

  // Any other change that was out when the incident started.
  const suspectIds = suspects.map((suspect) => suspect.change.id);
  const otherChanges = (changes.data ?? []).filter(
    (change) => change.deployedAt <= incident.startedAt && !suspectIds.includes(change.id),
  );

  return (
    <Dialog title="What caused it?" onClose={onClose} busy={form.saving}>
      <DialogForm
        form={form}
        submitLabel="Resolve incident"
        footnote="This closes the incident. It can’t be reopened."
        onCancel={onClose}
      >
        <OptionGroup label="What caused it?" hideLabel error={cause.error}>
          {suspects.map(({ change, score }, index) => (
            <Option key={change.id} name="cause" checked={cause.value === change.id && !pickingAnother} onChange={() => pick(change.id)}>
              <RankBadge rank={index + 1} look={score === suspects[0].score ? 'first' : ''} />
              <span className="option-text">
                {change.title}
                <span className="quiet small">
                  {changeSummary(change)}, {when(change.deployedAt)}
                </span>
              </span>
              <span className="quiet">
                <span className="visually-hidden">Score </span>
                {score}
              </span>
            </Option>
          ))}
          <Option
            name="cause"
            checked={pickingAnother}
            onChange={() => {
              setPickingAnother(true);
              cause.onChange(undefined);
            }}
          >
            Another change
          </Option>
          {pickingAnother && (
            <SelectField
              label="Which change?"
              placeholder="Pick a change"
              options={otherChanges.map((change) => ({
                value: change.id,
                label: `${change.title} (${change.service.name}, ${when(change.deployedAt)})`,
              }))}
              hint={
                changes.error?.message ??
                (changes.data && otherChanges.length === 0
                  ? 'No other change was logged before this incident.'
                  : 'Any change logged before this incident started.')
              }
              value={cause.value ?? ''}
              onChange={(id) => cause.onChange(id || undefined)}
            />
          )}
          <Option name="cause" checked={cause.value === null} onChange={() => pick(null)}>
            Not caused by a change
          </Option>
        </OptionGroup>
        {cause.value === null && <TextField label="What was it?" multiline rows={3} maxLength={500} {...form.field('causeNote')} />}
      </DialogForm>
    </Dialog>
  );
}
