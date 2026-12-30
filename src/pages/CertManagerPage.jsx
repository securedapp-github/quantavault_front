import React, { useEffect, useState } from 'react';
import PageHeader from '../components/PageHeader';
import Button from '../components/Button';
import certApi from '../utils/cert.api';
import './CertManagerPage.css';

const ALGORITHMS = ['ML-DSA', 'ECDSA-P256+ML-DSA-65', 'Ed25519+ML-DSA-65'];
const ENVIRONMENTS = ['Development', 'Production'];

export default function CertManagerPage() {
    const [tab, setTab] = useState('profiles');
    const [profiles, setProfiles] = useState([]);
    const [authorities, setAuthorities] = useState([]);
    const [certificates, setCertificates] = useState([]);
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');

    const [profileForm, setProfileForm] = useState({ name: '', algorithm: 'ML-DSA', environment: 'Development' });
    const [rootForm, setRootForm] = useState({ profileId: '', name: 'Root CA', subjectDN: 'CN=QuantumVault Root CA', validityDays: 3650 });
    const [icaForm, setIcaForm] = useState({ rootId: '', profileId: '', name: 'Intermediate CA', subjectDN: 'CN=QuantumVault Intermediate CA', csrPem: '', validityDays: 1825 });
    const [csrForm, setCsrForm] = useState({ authorityId: '', name: 'Leaf Certificate', subjectDN: 'CN=leaf.quantumvault.local', csrPem: '', sans: '', validityDays: 365 });
    const [crlCaId, setCrlCaId] = useState('');
    const [ocspSerial, setOcspSerial] = useState('');
    const [treeProfileId, setTreeProfileId] = useState('');
    const [output, setOutput] = useState(null);

    const loadData = async () => {
        try {
            const [p, a, c] = await Promise.all([
                certApi.listProfiles(),
                certApi.listAuthorities(),
                certApi.listCertificates(),
            ]);
            const profileList = Array.isArray(p) ? p : [];
            const authList = Array.isArray(a) ? a : [];
            const certList = Array.isArray(c) ? c : [];
            setProfiles(profileList);
            setAuthorities(authList);
            setCertificates(certList);
            if (profileList.length && !rootForm.profileId) {
                setRootForm((f) => ({ ...f, profileId: profileList[0].id }));
                setIcaForm((f) => ({ ...f, profileId: profileList[0].id }));
            }
            if (profileList.length && !treeProfileId) {
                setTreeProfileId(profileList[0].id);
            }
            const activeRoots = authList.filter((ca) => ca.type === 'root' && ca.status === 'active');
            if (activeRoots.length && !icaForm.rootId) {
                setIcaForm((f) => ({ ...f, rootId: activeRoots[0].id }));
            }
        } catch (err) {
            setError(err?.message || 'Failed to load certificate data');
        }
    };

    useEffect(() => {
        loadData();
    }, []);

    const runAction = async (fn, successMsg) => {
        setError('');
        setMessage('');
        try {
            const res = await fn();
            setOutput(res);
            setMessage(successMsg);
            await loadData();
        } catch (err) {
            setError(err?.message || 'Operation failed');
        }
    };

    return (
        <div className="page cert-manager-page">
            <PageHeader
                title="Certificate Authority (PQC / Hybrid)"
                subtitle="Manage certificate profiles, Root & Intermediate CAs, CSR enrollment, CRL, and OCSP"
            />
            <div className="page-content">
                <div className="cert-tabs">
                    {[
                        { key: 'profiles', label: 'Profiles' },
                        { key: 'authorities', label: 'Authorities' },
                        { key: 'certificates', label: 'Certificates' },
                        { key: 'crl-ocsp', label: 'CRL / OCSP' },
                    ].map((t) => (
                        <Button key={t.key} variant={tab === t.key ? 'primary' : 'secondary'} onClick={() => setTab(t.key)}>
                            {t.label}
                        </Button>
                    ))}
                </div>

                {message && <div className="cert-alert cert-alert-success">{message}</div>}
                {error && <div className="cert-alert cert-alert-error">{error}</div>}

                <div className="cert-grid">
                    {tab === 'profiles' && (
                        <>
                            <div className="cert-card">
                                <h3>Create Certificate Profile</h3>
                                <div className="cert-form-row">
                                    <input className="cert-input" placeholder="Profile Name" value={profileForm.name} onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })} />
                                    <select className="cert-select" value={profileForm.algorithm} onChange={(e) => setProfileForm({ ...profileForm, algorithm: e.target.value })}>
                                        {ALGORITHMS.map((a) => <option key={a} value={a}>{a}</option>)}
                                    </select>
                                    <select className="cert-select" value={profileForm.environment} onChange={(e) => setProfileForm({ ...profileForm, environment: e.target.value })}>
                                        {ENVIRONMENTS.map((env) => <option key={env} value={env}>{env}</option>)}
                                    </select>
                                    <Button onClick={() => runAction(() => certApi.createProfile(profileForm), 'Profile created successfully')}>Create Profile</Button>
                                </div>
                            </div>

                            <div className="cert-card">
                                <h3>Existing Profiles ({profiles.length})</h3>
                                {profiles.length === 0 ? (
                                    <p className="cert-empty">No profiles created yet.</p>
                                ) : (
                                    <div className="cert-table-wrap">
                                        <table className="cert-table">
                                            <thead>
                                                <tr>
                                                    <th>Name</th>
                                                    <th>Algorithm</th>
                                                    <th>Environment</th>
                                                    <th>Backend</th>
                                                    <th>Profile ID</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {profiles.map((p) => (
                                                    <tr key={p.id}>
                                                        <td>{p.name}</td>
                                                        <td>{p.algorithm}</td>
                                                        <td>{p.environment}</td>
                                                        <td><span className={`cert-badge ${p.isHsm ? 'cert-badge-hsm' : ''}`}>{p.isHsm ? 'HSM' : 'Software'}</span></td>
                                                        <td className="cert-code">{p.id}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </div>
                        </>
                    )}

                    {tab === 'authorities' && (
                        <>
                            <div className="cert-card">
                                <h3>Setup Root CA</h3>
                                <div className="cert-form-row">
                                    <select
                                        className="cert-select"
                                        value={rootForm.profileId}
                                        onChange={(e) => setRootForm({ ...rootForm, profileId: e.target.value })}
                                    >
                                        <option value="">Select Profile</option>
                                        {profiles.map((p) => (
                                            <option key={p.id} value={p.id}>
                                                {p.name} ({p.algorithm} - {p.environment})
                                            </option>
                                        ))}
                                    </select>
                                    <input className="cert-input" placeholder="CA Name" value={rootForm.name} onChange={(e) => setRootForm({ ...rootForm, name: e.target.value })} />
                                    <input className="cert-input" placeholder="Subject DN" value={rootForm.subjectDN} onChange={(e) => setRootForm({ ...rootForm, subjectDN: e.target.value })} />
                                    <Button disabled={!rootForm.profileId} onClick={() => runAction(() => certApi.setupRootCA(rootForm), 'Root CA created successfully')}>Setup Root CA</Button>
                                </div>
                            </div>

                            <div className="cert-card">
                                <h3>Issue Intermediate CA</h3>
                                <div className="cert-form-row">
                                    <select
                                        className="cert-select"
                                        value={icaForm.rootId}
                                        onChange={(e) => setIcaForm({ ...icaForm, rootId: e.target.value })}
                                    >
                                        <option value="">Select Root CA</option>
                                        {authorities
                                            .filter((ca) => ca.type === 'root' && ca.status === 'active')
                                            .map((ca) => (
                                                <option key={ca.id} value={ca.id}>
                                                    {ca.name} ({ca.algorithm} - v{ca.version})
                                                </option>
                                            ))}
                                    </select>
                                    <select
                                        className="cert-select"
                                        value={icaForm.profileId}
                                        onChange={(e) => setIcaForm({ ...icaForm, profileId: e.target.value })}
                                    >
                                        <option value="">Select Profile</option>
                                        {profiles.map((p) => (
                                            <option key={p.id} value={p.id}>
                                                {p.name} ({p.algorithm} - {p.environment})
                                            </option>
                                        ))}
                                    </select>
                                    <input className="cert-input" placeholder="ICA Name" value={icaForm.name} onChange={(e) => setIcaForm({ ...icaForm, name: e.target.value })} />
                                    <input className="cert-input" placeholder="Subject DN" value={icaForm.subjectDN} onChange={(e) => setIcaForm({ ...icaForm, subjectDN: e.target.value })} />
                                    <input className="cert-input" placeholder="Optional CSR PEM" value={icaForm.csrPem} onChange={(e) => setIcaForm({ ...icaForm, csrPem: e.target.value })} />
                                    <Button disabled={!icaForm.rootId} onClick={() => runAction(() => certApi.issueIntermediate(icaForm.rootId, icaForm), 'Intermediate CA issued successfully')}>Issue ICA</Button>
                                </div>
                            </div>

                            <div className="cert-card">
                                <h3>Existing Authorities ({authorities.length})</h3>
                                {authorities.length === 0 ? (
                                    <p className="cert-empty">No authorities created yet.</p>
                                ) : (
                                    <div className="cert-table-wrap">
                                        <table className="cert-table">
                                            <thead>
                                                <tr>
                                                    <th>Name</th>
                                                    <th>Type</th>
                                                    <th>Algorithm</th>
                                                    <th>Backend</th>
                                                    <th>Status</th>
                                                    <th>CA ID</th>
                                                    <th>Actions</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {authorities.map((ca) => (
                                                    <tr key={ca.id}>
                                                        <td>{ca.name}</td>
                                                        <td>{ca.type}</td>
                                                        <td>{ca.algorithm}</td>
                                                        <td><span className={`cert-badge ${ca.isHsm ? 'cert-badge-hsm' : ''}`}>{ca.isHsm ? 'HSM' : 'Software'}</span></td>
                                                        <td><span className={`cert-badge ${ca.status === 'active' ? 'cert-badge-hsm' : 'cert-badge-revoked'}`}>{ca.status}</span></td>
                                                        <td className="cert-code">{ca.id}</td>
                                                        <td>
                                                            {ca.status === 'active' && (
                                                                <Button variant="secondary" onClick={() => runAction(() => certApi.rotateAuthority(ca.id), 'CA rotated successfully')}>Rotate</Button>
                                                            )}
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </div>
                        </>
                    )}

                    {tab === 'certificates' && (
                        <>
                            <div className="cert-card">
                                <h3>Sign Leaf CSR</h3>
                                <div className="cert-form-row">
                                    <select
                                        className="cert-select"
                                        value={csrForm.authorityId}
                                        onChange={(e) => setCsrForm({ ...csrForm, authorityId: e.target.value })}
                                    >
                                        <option value="">Select Issuing CA</option>
                                        {authorities
                                            .filter((ca) => ca.status === 'active')
                                            .map((ca) => (
                                                <option key={ca.id} value={ca.id}>
                                                    {ca.name} ({ca.type} - {ca.algorithm})
                                                </option>
                                            ))}
                                    </select>
                                    <input className="cert-input" placeholder="Certificate Name" value={csrForm.name} onChange={(e) => setCsrForm({ ...csrForm, name: e.target.value })} />
                                    <input className="cert-input" placeholder="Subject DN" value={csrForm.subjectDN} onChange={(e) => setCsrForm({ ...csrForm, subjectDN: e.target.value })} />
                                    <input className="cert-input" placeholder="CSR / Public Key PEM" value={csrForm.csrPem} onChange={(e) => setCsrForm({ ...csrForm, csrPem: e.target.value })} />
                                    <Button disabled={!csrForm.authorityId} onClick={() => runAction(() => certApi.signCsr({ ...csrForm, sans: csrForm.sans ? csrForm.sans.split(',') : [] }), 'Certificate issued successfully')}>Sign CSR</Button>
                                </div>
                            </div>

                            <div className="cert-card">
                                <h3>Issued Certificates ({certificates.length})</h3>
                                {certificates.length === 0 ? (
                                    <p className="cert-empty">No certificates issued yet.</p>
                                ) : (
                                    <div className="cert-table-wrap">
                                        <table className="cert-table">
                                            <thead>
                                                <tr>
                                                    <th>Name</th>
                                                    <th>Algorithm</th>
                                                    <th>Status</th>
                                                    <th>Serial</th>
                                                    <th>Actions</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {certificates.map((c) => (
                                                    <tr key={c.id}>
                                                        <td>{c.name}</td>
                                                        <td>{c.algorithm}</td>
                                                        <td><span className={`cert-badge ${c.status === 'revoked' ? 'cert-badge-revoked' : 'cert-badge-hsm'}`}>{c.status}</span></td>
                                                        <td className="cert-code">{c.serialNumber}</td>
                                                        <td>
                                                            <div className="cert-actions">
                                                                <Button variant="secondary" onClick={() => runAction(() => certApi.getCertificateChain(c.id), 'Fetched certificate chain')}>Chain</Button>
                                                                <Button variant="secondary" onClick={() => runAction(() => certApi.renewCertificate(c.id), 'Certificate renewed')}>Renew</Button>
                                                                <Button variant="secondary" onClick={() => runAction(() => certApi.revokeCertificate(c.id, { reason: 'keyCompromise' }), 'Certificate revoked')}>Revoke</Button>
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                )}
                            </div>
                        </>
                    )}

                    {tab === 'crl-ocsp' && (() => {
                        const profileAuthorities = authorities.filter((ca) => ca.profileId === treeProfileId);
                        const profileCerts = certificates.filter((c) => c.profileId === treeProfileId);
                        const rootCAs = profileAuthorities.filter((ca) => ca.type === 'root');

                        const renderLeafList = (authorityId) => {
                            const leaves = profileCerts.filter((c) => c.authorityId === authorityId);
                            if (leaves.length === 0) return null;
                            return (
                                <div className="cert-tree-children">
                                    {leaves.map((leaf) => (
                                        <div key={leaf.id} className="cert-tree-node">
                                            <div>
                                                <span className="cert-badge">LEAF</span>{' '}
                                                <strong>{leaf.name}</strong> ({leaf.algorithm}) —{' '}
                                                <span className="cert-code">{leaf.serialNumber}</span>
                                            </div>
                                            <span className={`cert-badge ${leaf.status === 'revoked' ? 'cert-badge-revoked' : 'cert-badge-hsm'}`}>{leaf.status}</span>
                                        </div>
                                    ))}
                                </div>
                            );
                        };

                        return (
                            <>
                                <div className="cert-card">
                                    <h3>CRL & OCSP Responder</h3>
                                    <div className="cert-form-row" style={{ marginBottom: '12px' }}>
                                        <select className="cert-select" value={crlCaId} onChange={(e) => setCrlCaId(e.target.value)}>
                                            <option value="">Select CA for CRL</option>
                                            {authorities.map((ca) => (
                                                <option key={ca.id} value={ca.id}>
                                                    {ca.name} ({ca.type} - {ca.algorithm})
                                                </option>
                                            ))}
                                        </select>
                                        <Button disabled={!crlCaId} onClick={() => runAction(() => certApi.downloadCrl(crlCaId), 'CRL generated')}>Download CRL</Button>
                                    </div>
                                    <div className="cert-form-row">
                                        <input className="cert-input" placeholder="Certificate Serial Number" value={ocspSerial} onChange={(e) => setOcspSerial(e.target.value)} />
                                        <Button disabled={!ocspSerial} onClick={() => runAction(() => certApi.ocspStatus({ serialNumber: ocspSerial }), 'OCSP status retrieved')}>Check OCSP</Button>
                                    </div>
                                </div>

                                <div className="cert-card">
                                    <h3>Certificate Chain Tree by Profile</h3>
                                    <div className="cert-form-row">
                                        <select className="cert-select" value={treeProfileId} onChange={(e) => setTreeProfileId(e.target.value)}>
                                            <option value="">Select Profile</option>
                                            {profiles.map((p) => (
                                                <option key={p.id} value={p.id}>
                                                    {p.name} ({p.algorithm} - {p.environment})
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    {!treeProfileId ? (
                                        <p className="cert-empty">Select a profile to view its certificate hierarchy.</p>
                                    ) : rootCAs.length === 0 ? (
                                        <p className="cert-empty">No Root CAs found for this profile.</p>
                                    ) : (
                                        <div className="cert-tree">
                                            {rootCAs.map((root) => {
                                                const intermediates = profileAuthorities.filter(
                                                    (ca) => ca.type === 'intermediate' && ca.parentAuthorityId === root.id
                                                );
                                                return (
                                                    <div key={root.id}>
                                                        <div className="cert-tree-node">
                                                            <div>
                                                                <span className="cert-badge">ROOT CA</span>{' '}
                                                                <strong>{root.name}</strong> ({root.algorithm}) —{' '}
                                                                <span className="cert-code">{root.serialNumber}</span>
                                                            </div>
                                                            <span className={`cert-badge ${root.status === 'active' ? 'cert-badge-hsm' : 'cert-badge-revoked'}`}>{root.status}</span>
                                                        </div>
                                                        {renderLeafList(root.id)}
                                                        {intermediates.length > 0 && (
                                                            <div className="cert-tree-children">
                                                                {intermediates.map((ica) => (
                                                                    <div key={ica.id}>
                                                                        <div className="cert-tree-node">
                                                                            <div>
                                                                                <span className="cert-badge">INTERMEDIATE CA</span>{' '}
                                                                                <strong>{ica.name}</strong> ({ica.algorithm}) —{' '}
                                                                                <span className="cert-code">{ica.serialNumber}</span>
                                                                            </div>
                                                                            <span className={`cert-badge ${ica.status === 'active' ? 'cert-badge-hsm' : 'cert-badge-revoked'}`}>{ica.status}</span>
                                                                        </div>
                                                                        {renderLeafList(ica.id)}
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        )}
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            </>
                        );
                    })()}

                    {output && (
                        <div className="cert-card">
                            <h3>Response Output</h3>
                            <pre className="cert-output">{JSON.stringify(output, null, 2)}</pre>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
