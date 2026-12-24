import { createIncident, listServices } from '../api/endpoints.js';
import { severityLabels } from '../helpers/labels.js';
import { clock, parseTime } from '../helpers/time.js';
import { useForm } from '../helpers/useForm.js';
import { useLoad } from '../helpers/useLoad.js';
import Dialog from './Dialog.jsx';
import DialogForm from './DialogForm.jsx';
import Option from './Option.jsx';
import OptionGroup from './OptionGroup.jsx';
import SelectField from './SelectField.jsx';
import SeverityBadge from './SeverityBadge.jsx';
import TextField from './TextField.jsx';
import TimeField from './TimeField.jsx';

export default function OpenIncidentDialog({ onClose, onOpened }) {
  const services = useLoad(listServices);
  const form = useForm(
    { title: '', serviceId: '', severity: null, startedAt: { time: clock(Date.now()), day: 'today', date: '' } },
    async (values) => {
      const startedAt = parseTime(values.startedAt);
      onOpened(await createIncident({ ...values, startedAt }));
    },
  );
  const severity = form.field('severity');

  return (
    <Dialog title="Open an incident" onClose={onClose} busy={form.saving}>
      <DialogForm form={form} submitLabel="Open incident" footnote="You’ll be the lead." onCancel={onClose}>
        <TextField label="What’s broken?" placeholder="Room search returns no hotels" maxLength={140} {...form.field('title')} />
        <div className="form-pair">
          <SelectField
            label="Broken service"
            placeholder="Pick a service"
            options={(services.data ?? []).map((service) => ({ value: service.id, label: service.name }))}
            hint={services.error?.message ?? (services.data?.length === 0 && 'Add a service first, on the Services page.')}
            {...form.field('serviceId')}
          />
          <TimeField label="When did it start?" {...form.field('startedAt')} />
        </div>
        <OptionGroup label="Severity" error={severity.error} columns>
          {[1, 2, 3].map((level) => (
            <Option
              key={level}
              name="severity"
              checked={severity.value === level}
              onChange={() => severity.onChange(level)}
              showRadio={false}
            >
              <SeverityBadge severity={level} />
              {severityLabels[level]}
            </Option>
          ))}
        </OptionGroup>
      </DialogForm>
    </Dialog>
  );
}
