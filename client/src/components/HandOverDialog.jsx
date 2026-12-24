import { useState } from 'react';
import { handOver, listServices, listUsers } from '../api/endpoints.js';
import { useSession } from '../helpers/session.js';
import { useForm } from '../helpers/useForm.js';
import { useLoad } from '../helpers/useLoad.js';
import Avatar from './Avatar.jsx';
import Dialog from './Dialog.jsx';
import DialogForm from './DialogForm.jsx';
import Icon from './Icon.jsx';
import Option from './Option.jsx';
import OptionGroup from './OptionGroup.jsx';

export default function HandOverDialog({ incident, onClose, onHandedOver, onAlreadyResolved, onNotAllowed }) {
  const { user } = useSession();
  const people = useLoad(() => Promise.all([listUsers(), listServices()]));
  const [search, setSearch] = useState('');

  const form = useForm({ leadId: '' }, async ({ leadId }) => {
    try {
      onHandedOver(await handOver(incident.id, leadId));
    } catch (error) {
      if (error.code === 'already_resolved') return onAlreadyResolved();
      // Someone else handed it over first. The page then shows who leads now.
      if (error.code === 'not_allowed') onNotAllowed();
      throw error;
    }
  });
  const lead = form.field('leadId');

  const [users, services] = people.data ?? [[], []];
  const ownedBy = (person) =>
    services.filter((service) => service.owners.some((owner) => owner.id === person.id)).map((service) => service.name);
  const ownsBrokenService = (person) => ownedBy(person).includes(incident.service.name);

  // The broken service's owners come first: they are the most likely to take over.
  const matches = (person, text) => person.name.toLowerCase().includes(text.trim().toLowerCase());
  const candidates = users
    .filter((person) => person.id !== incident.lead.id && matches(person, search))
    .sort((a, b) => ownsBrokenService(b) - ownsBrokenService(a));
  const picked = users.find((person) => person.id === lead.value);

  function find(text) {
    setSearch(text);
    if (picked && !matches(picked, text)) lead.onChange(''); // never hand over to someone who is out of sight
  }

  return (
    <Dialog
      small
      title="Hand over the lead"
      text={user.role === 'admin' ? undefined : 'You won’t be able to change this incident after that.'}
      onClose={onClose}
      busy={form.saving}
    >
      <DialogForm form={form} submitLabel={picked ? `Hand over to ${picked.name.split(' ')[0]}` : 'Hand over'} onCancel={onClose}>
        <label className="filter-box">
          <span className="visually-hidden">Find someone</span>
          <Icon name="investigating" />
          <input
            className="input"
            type="search"
            placeholder="Find someone"
            value={search}
            onChange={(event) => find(event.target.value)}
            onKeyDown={(event) => event.key === 'Enter' && event.preventDefault()} // Enter here must not send the form
          />
        </label>
        <div className="people-list">
          <OptionGroup label="New lead" hideLabel error={lead.error}>
            {candidates.map((person) => (
              <Option key={person.id} name="lead" checked={lead.value === person.id} onChange={() => lead.onChange(person.id)}>
                <Avatar name={person.name} size={32} />
                <span className="option-text">
                  {person.name}
                  <span className="quiet small">{ownedBy(person).join(', ') || 'Owns no service'}</span>
                </span>
              </Option>
            ))}
          </OptionGroup>
          {people.data && candidates.length === 0 && <p className="quiet">Nobody else matches.</p>}
          {people.error && <p className="quiet">{people.error.message}</p>}
        </div>
      </DialogForm>
    </Dialog>
  );
}
