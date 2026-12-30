const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const authHeaders = () => {
    const token = localStorage.getItem('jwt_token');
    return {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
    };
};

async function request(path, options = {}) {
    const res = await fetch(`${API_URL}/cert${path}`, {
        ...options,
        headers: { ...authHeaders(), ...(options.headers || {}) },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
        const msg =
            (typeof data.message === 'string' && data.message) ||
            (typeof data.error === 'string' && data.error) ||
            (typeof data.error?.message === 'string' && data.error.message) ||
            `Request failed (${res.status})`;
        throw new Error(msg);
    }
    return data;
}

export const certApi = {
    // Profiles
    createProfile: (payload) => request('/profiles', { method: 'POST', body: JSON.stringify(payload) }),
    listProfiles: () => request('/profiles'),

    // Authorities & CA
    listAuthorities: (params = {}) => {
        const qs = new URLSearchParams(params).toString();
        return request(qs ? `/authorities?${qs}` : '/authorities');
    },
    createAuthority: (payload) => request('/authorities', { method: 'POST', body: JSON.stringify(payload) }),
    rotateAuthority: (id) => request(`/authorities/${id}/rotate`, { method: 'POST' }),
    setupRootCA: (payload) => request('/keys/setup-root-ca', { method: 'POST', body: JSON.stringify(payload) }),
    issueIntermediate: (rootId, payload) => request(`/keys/${rootId}/issue-intermediate`, { method: 'POST', body: JSON.stringify(payload) }),

    // Enrollments & Certificates
    submitEnrollment: (payload) => request('/enrollments', { method: 'POST', body: JSON.stringify(payload) }),
    signCsr: (payload) => request('/certificates/sign-csr', { method: 'POST', body: JSON.stringify(payload) }),
    listCertificates: (status) => request(status ? `/certificates?status=${encodeURIComponent(status)}` : '/certificates'),
    getCertificateById: (id) => request(`/certificates/${id}`),
    getCertificateChain: (id) => request(`/certificates/${id}/chain`),
    renewCertificate: (id, payload = {}) => request(`/certificates/${id}/renew`, { method: 'POST', body: JSON.stringify(payload) }),
    revokeCertificate: (id, payload = {}) => request(`/certificates/${id}/revoke`, { method: 'POST', body: JSON.stringify(payload) }),

    // CRL & OCSP
    downloadCrl: (caId) => request(`/crl/${caId}`),
    ocspStatus: (params) => {
        const qs = new URLSearchParams(params).toString();
        return request(`/ocsp?${qs}`);
    },
};

export default certApi;
