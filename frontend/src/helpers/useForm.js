import { useEffect, useRef, useState } from 'react';

// Holds what was typed, sends it, and puts the server's messages next to the right fields.
// Field names are the same as in docs/api.md, so `error.fields` can be used as it is.
export function useForm(initialValues, send) {
  const [values, setValues] = useState(initialValues);
  const [errors, setErrors] = useState({});
  const [failure, setFailure] = useState(null); // a refusal that isn't about one of these fields
  const [saving, setSaving] = useState(false);
  const [failedCount, setFailedCount] = useState(0);
  const formRef = useRef(null);

  // After a refused form, go to the first field that needs fixing.
  useEffect(() => {
    if (failedCount > 0) formRef.current?.querySelector('[aria-invalid="true"], [data-invalid] input')?.focus();
  }, [failedCount]);

  // Gives a form control its value, change handler and error.
  function field(name) {
    return {
      value: values[name],
      error: errors[name],
      onChange: (value) => {
        setValues((current) => ({ ...current, [name]: value }));
        setErrors((current) => ({ ...current, [name]: undefined }));
      },
    };
  }

  async function submit(event) {
    event.preventDefault();
    if (saving) return; // no double submit
    setSaving(true);
    setFailure(null);
    try {
      await send(values);
    } catch (error) {
      const fields = error.fields ?? {};
      setErrors(fields);
      // Without a message next to one of this form's fields, show the general one.
      const shownByField = Object.keys(fields).some((name) => name in values);
      if (!shownByField && error.code !== 'not_signed_in') setFailure(error);
      setFailedCount((count) => count + 1);
    } finally {
      setSaving(false);
    }
  }

  // Empties a field after it was sent, unless something else has been typed there meanwhile.
  function clear(name, sent) {
    setValues((current) => (current[name] === sent ? { ...current, [name]: initialValues[name] } : current));
  }

  return { field, submit, clear, failure, saving, formRef };
}
