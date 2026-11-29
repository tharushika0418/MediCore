import { useState, type FormEvent } from 'react';
import { ApiError } from '../api/client';
import type { Patient, PatientRequest } from '../types/patient';
import { today } from '../utils/dates';

interface PatientFormProps {
  patient?: Patient; // present = edit, absent = create
  onSubmit: (values: PatientRequest) => Promise<void>;
  onCancel: () => void;
}

type Errors = Partial<Record<keyof PatientRequest, string>>;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Same rules as PatientRequestDTO, so most mistakes are caught before the request.
// The server still validates everything; its messages are shown the same way.
function validate(values: PatientRequest, isCreate: boolean): Errors {
  const errors: Errors = {};
  const now = today();

  if (!values.name.trim()) errors.name = 'Name is required';
  else if (values.name.length > 100) errors.name = 'Name cannot exceed 100 characters';

  if (!values.email.trim()) errors.email = 'Email is required';
  else if (!EMAIL_PATTERN.test(values.email)) errors.email = 'Email should be valid';
  else if (values.email.length > 255) errors.email = 'Email cannot exceed 255 characters';

  if (!values.address.trim()) errors.address = 'Address is required';
  else if (values.address.length > 255) errors.address = 'Address cannot exceed 255 characters';

  if (!values.dateOfBirth) errors.dateOfBirth = 'Date of birth is required';
  else if (values.dateOfBirth >= now) errors.dateOfBirth = 'Date of birth must be in the past';

  if (isCreate) {
    if (!values.registeredDate) errors.registeredDate = 'Registered date is required';
    else if (values.registeredDate > now) errors.registeredDate = 'Registered date cannot be in the future';
  }
  return errors;
}

export function PatientForm({ patient, onSubmit, onCancel }: PatientFormProps) {
  const isCreate = !patient;
  const [values, setValues] = useState<PatientRequest>({
    name: patient?.name ?? '',
    email: patient?.email ?? '',
    address: patient?.address ?? '',
    dateOfBirth: patient?.dateOfBirth ?? '',
    ...(isCreate && { registeredDate: today() }),
  });
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const update = (field: keyof PatientRequest) => (e: { target: { value: string } }) => {
    setValues((v) => ({ ...v, [field]: e.target.value }));
    setErrors((errs) => ({ ...errs, [field]: undefined }));
  };

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const clientErrors = validate(values, isCreate);
    setErrors(clientErrors);
    setFormError(null);
    if (Object.keys(clientErrors).length > 0) return;

    setSubmitting(true);
    try {
      await onSubmit({ ...values, name: values.name.trim(), email: values.email.trim(), address: values.address.trim() });
    } catch (err) {
      if (err instanceof ApiError) {
        setErrors(err.fieldErrors);
        setFormError(err.message);
      } else {
        setFormError('Something went wrong. Please try again.');
      }
      setSubmitting(false);
    }
  }

  const field = (name: keyof PatientRequest, label: string, type = 'text', extra: object = {}) => (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      <input
        id={name}
        type={type}
        value={values[name] ?? ''}
        onChange={update(name)}
        aria-invalid={!!errors[name]}
        aria-describedby={errors[name] ? `${name}-error` : undefined}
        {...extra}
      />
      {errors[name] && <span id={`${name}-error`} className="field-error">{errors[name]}</span>}
    </div>
  );

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="modal-body">
        {formError && <div className="alert error" role="alert">{formError}</div>}
        {field('name', 'Full name', 'text', { autoFocus: true, autoComplete: 'off' })}
        {field('email', 'Email', 'email', { autoComplete: 'off' })}
        {field('address', 'Address')}
        <div className="field-row">
          {field('dateOfBirth', 'Date of birth', 'date', { max: today() })}
          {isCreate && field('registeredDate', 'Registered date', 'date', { max: today() })}
        </div>
      </div>
      <footer className="modal-footer">
        <button type="button" className="button secondary" onClick={onCancel} disabled={submitting}>Cancel</button>
        <button type="submit" className="button primary" disabled={submitting}>
          {submitting ? 'Saving…' : isCreate ? 'Add patient' : 'Save changes'}
        </button>
      </footer>
    </form>
  );
}
