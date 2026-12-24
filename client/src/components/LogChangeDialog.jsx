import { useEffect, useState } from 'react';
import { createChange, listServices } from '../api/endpoints.js';
import { changeTypeLabels } from '../helpers/labels.js';
import { canEditService } from '../helpers/permissions.js';
import { useSession } from '../helpers/session.js';
import { clock, parseTime } from '../helpers/time.js';
import { useForm } from '../helpers/useForm.js';
import { useLoad } from '../helpers/useLoad.js';
import Dialog from './Dialog.jsx';
import DialogForm from './DialogForm.jsx';
import FormMessage from './FormMessage.jsx';
import Icon from './Icon.jsx';
import Option from './Option.jsx';
import OptionGroup from './OptionGroup.jsx';
import Segmented from './Segmented.jsx';
import SelectField from './SelectField.jsx';
import ServiceDialog from './ServiceDialog.jsx';
import TextField from './TextField.jsx';
import TimeField from './TimeField.jsx';

const testResults = [
  { value: 'passed', label: 'Passed' },
  { value: 'failed', label: 'Failed' },
  { value: 'skipped', label: 'Skipped' },
];

export default function LogChangeDialog({ serviceId = '', onClose, onLogged }) {
  const { user } = useSession();
  const services = useLoad(listServices);
  const [addingService, setAddingService] = useState(false);

  const form = useForm(
    {
      title: '',
      type: 'deploy',
      serviceId,
      deployedAt: { time: clock(Date.now()), day: 'today', date: '' },
      tests: 'passed',
      linesChanged: '',
      url: '',
    },
    async (values) => {
      const lines = values.linesChanged.trim();
      onLogged(
        await createChange({
          ...values,
          deployedAt: parseTime(values.deployedAt),
          linesChanged: /^\d+$/.test(lines) ? Number(lines) : null,
        }),
      );
    },
  );
  const service = form.field('serviceId');
  const type = form.field('type');
  const tests = form.field('tests');
  const ownServices = services.data?.filter((item) => canEditService(user, item));

  // The page can be about a service this person can't log changes for. Then they pick one themselves.
  useEffect(() => {
    if (ownServices && !ownServices.some((item) => item.id === service.value)) service.onChange('');
  }, [services.data]);

  function serviceAdded(added) {
    services.setData([...services.data, added]);
    service.onChange(added.id);
    setAddingService(false);
  }

  if (addingService) {
    return <ServiceDialog onClose={onClose} onSaved={serviceAdded} />;
  }

  if (ownServices?.length === 0) {
    return (
      <Dialog title="Log a change" onClose={onClose}>
        <div className="dialog-body">
          <div className="banner">
            <Icon name="lock" />
            <p>Only a service’s owners or an admin can log its changes. You don’t own a service yet.</p>
          </div>
        </div>
        <FormMessage>{services.error?.message}</FormMessage>
        <div className="dialog-foot">
          <button type="button" className="button" onClick={onClose}>
            Close
          </button>
          <button type="button" className="button button-primary" onClick={() => setAddingService(true)}>
            Add service
          </button>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog title="Log a change" onClose={onClose} busy={form.saving}>
      <DialogForm form={form} submitLabel="Log change" onCancel={onClose}>
        <TextField label="What changed?" placeholder="Hide sold-out hotels" maxLength={140} {...form.field('title')} />
        <OptionGroup label="Type" error={type.error} columns>
          {Object.entries(changeTypeLabels).map(([value, label]) => (
            <Option key={value} name="type" checked={type.value === value} onChange={() => type.onChange(value)} showRadio={false}>
              <Icon name={value} />
              {label}
            </Option>
          ))}
        </OptionGroup>
        <div className="form-pair">
          <SelectField
            label="Service"
            placeholder="Pick a service"
            options={(ownServices ?? []).map((item) => ({ value: item.id, label: item.name }))}
            hint={services.error?.message ?? (user.role !== 'admin' && 'Only services you own.')}
            {...service}
          />
          <TimeField label="When?" {...form.field('deployedAt')} />
        </div>
        <div className="form-pair">
          <div className="field">
            <span aria-hidden="true">Tests</span>
            <Segmented label="Tests" options={testResults} value={tests.value} onChange={tests.onChange} />
          </div>
          <TextField label="Lines changed" inputMode="numeric" maxLength={7} {...form.field('linesChanged')} />
        </div>
        <TextField
          label="Link"
          hint="Optional"
          type="url"
          placeholder="https://git.example.com/changes/1173"
          maxLength={500}
          {...form.field('url')}
        />
      </DialogForm>
    </Dialog>
  );
}
