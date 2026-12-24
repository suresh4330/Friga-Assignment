import { useState } from 'react';
import { createService, listServices, listUsers, updateService } from '../api/endpoints.js';
import { useSession } from '../helpers/session.js';
import { useForm } from '../helpers/useForm.js';
import { useLoad } from '../helpers/useLoad.js';
import ChipPicker from './ChipPicker.jsx';
import Dialog from './Dialog.jsx';
import DialogForm from './DialogForm.jsx';
import TextField from './TextField.jsx';

// Adds a service, or edits one when `service` is given.
// `dependsOnIds` picks dependencies in advance for a new service.
export default function ServiceDialog({ service, dependsOnIds = [], onClose, onSaved }) {
  const { user } = useSession();
  const choices = useLoad(() => Promise.all([listUsers(), listServices()]));
  const [users, services] = choices.data ?? [[], []];

  // Kept from when the dialog opened, to tell later what the person changed.
  const [initialValues] = useState({
    name: service?.name ?? '',
    description: service?.description ?? '',
    ownerIds: service ? service.owners.map((owner) => owner.id) : [user.id],
    dependsOnIds: service ? service.dependsOn.map((item) => item.id) : dependsOnIds,
  });

  const form = useForm(initialValues, async (values) => {
    onSaved(await (service ? updateService(service.id, changedFields(initialValues, values)) : createService(values)));
  });

  const people = users.map((person) => ({ ...person, label: person.id === user.id ? `${person.name} (you)` : person.name }));
  const otherServices = services.filter((item) => item.id !== service?.id); // a service can't depend on itself

  return (
    <Dialog title={service ? `Edit ${service.name}` : 'Add a service'} onClose={onClose} busy={form.saving}>
      <DialogForm form={form} submitLabel={service ? 'Save changes' : 'Add service'} onCancel={onClose}>
        <TextField label="Name" maxLength={60} {...form.field('name')} />
        <TextField label="What it does" hint="Optional" maxLength={200} {...form.field('description')} />
        <ChipPicker
          label="Owners"
          hint="Can edit it and log its changes"
          people
          options={people}
          lockedId={service ? undefined : user.id}
          {...form.field('ownerIds')}
        />
        {otherServices.length > 0 && <ChipPicker label="Depends on" options={otherServices} {...form.field('dependsOnIds')} />}
        {choices.error && <p className="quiet small">{choices.error.message}</p>}
      </DialogForm>
    </Dialog>
  );
}

// An edit sends only these, so it can't undo what someone else changed in the other fields meanwhile.
function changedFields(before, after) {
  return Object.fromEntries(Object.entries(after).filter(([name, value]) => !isSame(before[name], value)));
}

// Owners and dependencies are lists of ids. Their order doesn't matter.
function isSame(a, b) {
  if (!Array.isArray(a)) return a === b;
  return a.length === b.length && a.every((id) => b.includes(id));
}
