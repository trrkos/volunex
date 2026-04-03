import React, { useEffect, useMemo, useState } from 'react';
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Button, TextField, toast } from '../../../components/ui';
import { getAuthToken } from '../../../api/client';

type CompanyOption = { id: string; name: string; slug: string };

type EsgReportData = {
  company: {
    id: string;
    name: string;
    industry: string;
    logoUrl: string | null;
    employeesCount: number;
  };
  period: { from: string; to: string; label: string };
  summary: {
    totalVolunteers: number;
    totalHours: number;
    totalProjects: number;
    totalCertificates: number;
    avgHoursPerVolunteer: number;
    volunteerParticipationRate: number;
  };
  categoriesBreakdown: Array<{
    category: string;
    hours: number;
    volunteers: number;
    percentOfTotal: number;
  }>;
  monthlyDynamics: Array<{
    month: string;
    hours: number;
    volunteers: number;
    newProjects: number;
  }>;
  topVolunteers: Array<{ name: string; hours: number; projects: number; certificates: number }>;
  sdgAlignment: Array<{ goal: string; number: number; hours: number; icon: string }>;
  impactMetrics: { co2Prevented: number; mealsEquivalent: number; treesEquivalent: number };
};

const ESG_ENABLED = (import.meta.env.VITE_FEATURE_ESG ?? '').toLowerCase() === 'true';

const YearRangePicker = ({
  from,
  to,
  setFrom,
  setTo,
}: {
  from: string;
  to: string;
  setFrom: (value: string) => void;
  setTo: (value: string) => void;
}) => {
  const applyPreset = (preset: 'this-year' | 'last-year' | 'ytd') => {
    const now = new Date();
    const year = now.getUTCFullYear();
    if (preset === 'this-year') {
      setFrom(`${year}-01-01`);
      setTo(`${year}-12-31`);
      return;
    }
    if (preset === 'last-year') {
      setFrom(`${year - 1}-01-01`);
      setTo(`${year - 1}-12-31`);
      return;
    }
    setFrom(`${year}-01-01`);
    setTo(now.toISOString().slice(0, 10));
  };

  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-4">
      <div className="text-xs font-bold uppercase tracking-wider text-stone-500">Date Range</div>
      <div className="mt-3 grid grid-cols-1 gap-3">
        <TextField label="From" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        <TextField label="To" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={() => applyPreset('this-year')}>This Year</Button>
        <Button size="sm" variant="outline" onClick={() => applyPreset('last-year')}>Last Year</Button>
        <Button size="sm" variant="outline" onClick={() => applyPreset('ytd')}>YTD</Button>
      </div>
    </div>
  );
};

const CompanySelector = ({
  companies,
  companyId,
  setCompanyId,
}: {
  companies: CompanyOption[];
  companyId: string;
  setCompanyId: (value: string) => void;
}) => (
  <div className="rounded-2xl border border-stone-200 bg-white p-4">
    <div className="text-xs font-bold uppercase tracking-wider text-stone-500">Company</div>
    <select
      value={companyId}
      onChange={(e) => setCompanyId(e.target.value)}
      className="mt-3 w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-stone-900/20"
    >
      {companies.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
        </option>
      ))}
    </select>
  </div>
);

export const ESGReportPage: React.FC = () => {
  const [companies, setCompanies] = useState<CompanyOption[]>([]);
  const [companyId, setCompanyId] = useState('');
  const [from, setFrom] = useState(() => `${new Date().getUTCFullYear()}-01-01`);
  const [to, setTo] = useState(() => new Date().toISOString().slice(0, 10));
  const [anonymizeNames, setAnonymizeNames] = useState(false);
  const [reportData, setReportData] = useState<EsgReportData | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [loadingPdf, setLoadingPdf] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);
  const [showEmailModal, setShowEmailModal] = useState(false);
  const [recipientEmail, setRecipientEmail] = useState('');

  const baseUrl = useMemo(
    () => (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, ''),
    [],
  );
  const token = useMemo(() => getAuthToken(), []);

  useEffect(() => {
    if (!ESG_ENABLED || !baseUrl || !token) return;
    const controller = new AbortController();
    fetch(`${baseUrl}/admin/companies`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    })
      .then((res) => (res.ok ? res.json() : []))
      .then((items: CompanyOption[]) => {
        if (Array.isArray(items)) {
          setCompanies(items);
          if (items.length > 0) setCompanyId((prev) => prev || items[0].id);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [baseUrl, token]);

  useEffect(() => {
    if (!ESG_ENABLED || !companyId || !baseUrl || !token) return;
    const controller = new AbortController();
    setLoadingPreview(true);
    fetch(`${baseUrl}/admin/esg/data?companyId=${encodeURIComponent(companyId)}&from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) {
          const payload = await res.json().catch(() => ({}));
          throw new Error((payload as { message?: string }).message ?? 'Failed to load ESG data');
        }
        return res.json() as Promise<EsgReportData>;
      })
      .then((data) => setReportData(data))
      .catch((e) => {
        if (!controller.signal.aborted) toast.error(e instanceof Error ? e.message : 'Failed to load ESG data');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingPreview(false);
      });
    return () => controller.abort();
  }, [baseUrl, companyId, from, to, token]);

  const downloadPdf = async () => {
    if (!baseUrl || !token || !companyId) return;
    setLoadingPdf(true);
    try {
      const res = await fetch(`${baseUrl}/admin/esg/report/pdf`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          companyId,
          from,
          to,
          includeTopVolunteers: true,
          anonymizeNames,
        }),
      });
      if (!res.ok) {
        const payload = await res.json().catch(() => ({}));
        throw new Error((payload as { message?: string }).message ?? 'PDF generation failed');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'ESG-Report.pdf';
      a.click();
      URL.revokeObjectURL(url);
      toast.success('PDF downloaded');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'PDF generation failed');
    } finally {
      setLoadingPdf(false);
    }
  };

  const sendByEmail = async () => {
    if (!baseUrl || !token || !companyId || !recipientEmail.trim()) return;
    setSendingEmail(true);
    try {
      const res = await fetch(`${baseUrl}/admin/esg/report/email`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          companyId,
          from,
          to,
          recipientEmail: recipientEmail.trim(),
        }),
      });
      const payload = (await res.json().catch(() => ({}))) as { sent?: boolean; reason?: string; message?: string };
      if (!res.ok) throw new Error(payload.message ?? 'Email sending failed');
      if (payload.sent) {
        toast.success('Report sent');
        setShowEmailModal(false);
      } else {
        toast.error(payload.reason ?? 'Email was not sent');
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Email sending failed');
    } finally {
      setSendingEmail(false);
    }
  };

  const exportCsv = async () => {
    if (!baseUrl || !token) return;
    try {
      const params = new URLSearchParams({ from, to });
      if (companyId) params.set('companyId', companyId);
      const res = await fetch(`${baseUrl}/admin/export/hours?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        const payload = await res.json().catch(() => ({}));
        throw new Error((payload as { message?: string }).message ?? 'CSV export failed');
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `hours-${from}-${to}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('CSV exported');
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'CSV export failed');
    }
  };

  if (!ESG_ENABLED) {
    return (
      <div className="rounded-[2rem] border border-stone-200 bg-white p-6">
        <h2 className="text-2xl font-serif text-stone-900">ESG Reports</h2>
        <p className="mt-2 text-stone-600">Feature is disabled. Enable `VITE_FEATURE_ESG=true` to use this page.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-serif text-stone-900">ESG Reports</h2>
        <p className="mt-1 text-sm text-stone-500">Generate and deliver company ESG impact reports.</p>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <aside className="xl:col-span-3 space-y-4">
          <CompanySelector companies={companies} companyId={companyId} setCompanyId={setCompanyId} />
          <YearRangePicker from={from} to={to} setFrom={setFrom} setTo={setTo} />
          <div className="rounded-2xl border border-stone-200 bg-white p-4">
            <label className="inline-flex items-center gap-2 text-sm text-stone-700">
              <input
                type="checkbox"
                checked={anonymizeNames}
                onChange={(e) => setAnonymizeNames(e.target.checked)}
                className="h-4 w-4 rounded border-stone-300"
              />
              Anonymize volunteer names
            </label>
          </div>
        </aside>

        <section className="xl:col-span-9 space-y-4">
          <div className="flex flex-wrap gap-3">
            <Button onClick={() => void downloadPdf()} disabled={loadingPdf || !reportData}>
              {loadingPdf ? 'Generating PDF...' : 'Download PDF'}
            </Button>
            <Button variant="secondary" onClick={() => setShowEmailModal(true)} disabled={!reportData}>
              Send by Email
            </Button>
            <Button variant="outline" onClick={() => void exportCsv()}>
              Export CSV
            </Button>
          </div>

          {loadingPreview && <div className="rounded-2xl border border-stone-200 bg-white p-6 text-stone-500">Loading ESG preview...</div>}

          {!loadingPreview && reportData && (
            <>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
                {[
                  ['Volunteers', reportData.summary.totalVolunteers],
                  ['Hours', reportData.summary.totalHours],
                  ['Projects', reportData.summary.totalProjects],
                  ['Certificates', reportData.summary.totalCertificates],
                  ['Avg Hours', reportData.summary.avgHoursPerVolunteer],
                  ['Participation %', reportData.summary.volunteerParticipationRate],
                ].map(([label, value]) => (
                  <div key={label} className="rounded-2xl border border-stone-200 bg-white p-4">
                    <div className="text-xs uppercase tracking-wide text-stone-500">{label}</div>
                    <div className="mt-2 text-2xl font-bold text-stone-900">{value}</div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                <div className="rounded-2xl border border-stone-200 bg-white p-4">
                  <div className="mb-3 text-sm font-semibold text-stone-700">Categories</div>
                  <ResponsiveContainer width="100%" height={280}>
                    <BarChart data={reportData.categoriesBreakdown}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="category" tick={{ fontSize: 11 }} />
                      <YAxis />
                      <Tooltip />
                      <Bar dataKey="hours" fill="#16a34a" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="rounded-2xl border border-stone-200 bg-white p-4">
                  <div className="mb-3 text-sm font-semibold text-stone-700">Monthly Dynamics</div>
                  <ResponsiveContainer width="100%" height={280}>
                    <LineChart data={reportData.monthlyDynamics}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                      <YAxis />
                      <Tooltip />
                      <Line dataKey="hours" stroke="#16a34a" strokeWidth={3} dot={false} />
                      <Line dataKey="volunteers" stroke="#0f766e" strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded-2xl border border-stone-200 bg-white p-4">
                <div className="mb-3 text-sm font-semibold text-stone-700">SDG Alignment</div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {reportData.sdgAlignment.map((sdg) => (
                    <div key={`${sdg.number}-${sdg.goal}`} className="rounded-xl border border-stone-200 bg-stone-50 p-3">
                      <div className="text-lg">{sdg.icon} SDG {sdg.number}</div>
                      <div className="mt-1 text-sm font-medium text-stone-800">{sdg.goal}</div>
                      <div className="mt-2 text-sm text-stone-500">{sdg.hours} h</div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </section>
      </div>

      {showEmailModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-xl">
            <h3 className="text-xl font-semibold text-stone-900">Send ESG report by Email</h3>
            <div className="mt-4">
              <TextField
                label="Recipient Email"
                type="email"
                value={recipientEmail}
                onChange={(e) => setRecipientEmail(e.target.value)}
                placeholder="name@company.com"
              />
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <Button variant="outline" onClick={() => setShowEmailModal(false)} disabled={sendingEmail}>
                Cancel
              </Button>
              <Button onClick={() => void sendByEmail()} disabled={sendingEmail || !recipientEmail.trim()}>
                {sendingEmail ? 'Sending...' : 'Send'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
