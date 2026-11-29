import { useCallback, useEffect, useMemo, useState } from 'react';
import { ApiError } from '../api/client';
import { createPatient, deletePatient, getPatients, updatePatient } from '../api/patients';
import { Modal } from '../components/Modal';
import { PatientForm } from '../components/PatientForm';
import type { Patient, PatientRequest } from '../types/patient';
import { ageFrom, formatDate } from '../utils/dates';

type Dialog =
  | { type: 'create' }
  | { type: 'edit'; patient: Patient }
  | { type: 'delete'; patient: Patient }
  | null;

export function PatientsPage() {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [dialog, setDialog] = useState<Dialog>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setPatients(await getPatients());
    } catch (err) {
      setLoadError(err instanceof ApiError ? err.message : 'Could not load patients.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  // Success messages disappear after a few seconds
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 4000);
    return () => clearTimeout(timer);
  }, [notice]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    const sorted = [...patients].sort((a, b) => a.name.localeCompare(b.name));
    if (!term) return sorted;
    return sorted.filter((p) =>
      [p.name, p.email, p.address].some((value) => value.toLowerCase().includes(term)));
  }, [patients, search]);

  const closeDialog = useCallback(() => {
    setDialog(null);
    setDeleteError(null);
  }, []);

  async function handleCreate(values: PatientRequest) {
    const created = await createPatient(values);
    setPatients((list) => [...list, created]);
    setDialog(null);
    setNotice(`${created.name} was added.`);
  }

  async function handleUpdate(id: string, values: PatientRequest) {
    const updated = await updatePatient(id, values);
    setPatients((list) => list.map((p) => (p.id === id ? updated : p)));
    setDialog(null);
    setNotice(`${updated.name} was updated.`);
  }

  async function handleDelete(patient: Patient) {
    setDeleting(true);
    setDeleteError(null);
    try {
      await deletePatient(patient.id);
      setPatients((list) => list.filter((p) => p.id !== patient.id));
      setDialog(null);
      setNotice(`${patient.name} was deleted.`);
    } catch (err) {
      setDeleteError(err instanceof ApiError ? err.message : 'Could not delete the patient.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Patients</h1>
          <p className="muted">
            {loading ? 'Loading…' : `${patients.length} registered patient${patients.length === 1 ? '' : 's'}`}
          </p>
        </div>
        <button className="button primary" onClick={() => setDialog({ type: 'create' })}>+ Add patient</button>
      </div>

      {notice && <div className="alert success" role="status">{notice}</div>}

      <div className="card">
        <div className="card-toolbar">
          <input
            type="search"
            className="search"
            placeholder="Search by name, email or address"
            aria-label="Search patients"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        {loading ? (
          <div className="state"><span className="spinner" aria-label="Loading" /></div>
        ) : loadError ? (
          <div className="state">
            <p>{loadError}</p>
            <button className="button secondary" onClick={load}>Try again</button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="state">
            <p>{search ? `No patients match “${search}”.` : 'No patients yet.'}</p>
            {!search && <button className="button primary" onClick={() => setDialog({ type: 'create' })}>Add the first patient</button>}
          </div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Patient</th>
                  <th>Address</th>
                  <th>Date of birth</th>
                  <th className="actions-col"><span className="visually-hidden">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((patient) => (
                  <tr key={patient.id}>
                    <td>
                      <div className="patient-cell">
                        <span className="avatar">{patient.name.charAt(0).toUpperCase()}</span>
                        <div>
                          <div className="patient-name">{patient.name}</div>
                          <div className="muted small">{patient.email}</div>
                        </div>
                      </div>
                    </td>
                    <td>{patient.address}</td>
                    <td>
                      {formatDate(patient.dateOfBirth)}
                      <div className="muted small">{ageFrom(patient.dateOfBirth)} years</div>
                    </td>
                    <td className="actions-col">
                      <button className="button ghost" onClick={() => setDialog({ type: 'edit', patient })}>Edit</button>
                      <button className="button ghost danger" onClick={() => setDialog({ type: 'delete', patient })}>Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {dialog?.type === 'create' && (
        <Modal title="Add patient" onClose={closeDialog}>
          <PatientForm onSubmit={handleCreate} onCancel={closeDialog} />
        </Modal>
      )}

      {dialog?.type === 'edit' && (
        <Modal title="Edit patient" onClose={closeDialog}>
          <PatientForm
            patient={dialog.patient}
            onSubmit={(values) => handleUpdate(dialog.patient.id, values)}
            onCancel={closeDialog}
          />
        </Modal>
      )}

      {dialog?.type === 'delete' && (
        <Modal title="Delete patient" onClose={closeDialog}>
          <div className="modal-body">
            {deleteError && <div className="alert error" role="alert">{deleteError}</div>}
            <p>
              Delete <strong>{dialog.patient.name}</strong> ({dialog.patient.email})?
              This permanently removes the patient record.
            </p>
          </div>
          <footer className="modal-footer">
            <button className="button secondary" onClick={closeDialog} disabled={deleting}>Cancel</button>
            <button className="button danger-solid" onClick={() => handleDelete(dialog.patient)} disabled={deleting}>
              {deleting ? 'Deleting…' : 'Delete patient'}
            </button>
          </footer>
        </Modal>
      )}
    </>
  );
}
