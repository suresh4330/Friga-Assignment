import FormMessage from './FormMessage.jsx';

// A form inside a dialog: the fields, then a row with Cancel and the main button.
// `form` comes from useForm.
export default function DialogForm({ form, submitLabel, footnote, onCancel, children }) {
  return (
    <form ref={form.formRef} onSubmit={form.submit} noValidate>
      <div className="dialog-body form">{children}</div>
      <FormMessage>{form.failure?.message}</FormMessage>
      <div className="dialog-foot">
        {footnote && <p className="quiet small">{footnote}</p>}
        <button type="button" className="button" disabled={form.saving} onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="button button-primary" disabled={form.saving}>
          {form.saving ? 'Saving…' : submitLabel}
        </button>
      </div>
    </form>
  );
}
