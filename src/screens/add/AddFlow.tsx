import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, CheckCircle2, ChartPie, Clock, Plug, ReceiptText, X } from 'lucide-react';
import { BillStep, type BillStepValue } from './steps/BillStep';
import { DevicesStep } from './steps/DevicesStep';
import { UsageStep } from './steps/UsageStep';
import { ResultStep } from './steps/ResultStep';
import { calculateBreakdown, type CalcResult, type DeviceUsage } from '../../lib/calc';
import { requestInterstitial } from '../../lib/ads';
import { DEVICE_CATALOG, defaultHoursPerWeek } from '../../data/deviceCatalog';
import { setNavGuard } from '../../lib/navGuard';
import { supabase } from '../../lib/supabaseClient';
import { monthKeyFromIso, monthKeyOf, shiftMonth } from '../../lib/periodMonth';
import { useI18n } from '../../i18n/I18nContext';
import { isSeasonal, seasonOf } from '../../lib/season';
import { customEntry, customId, customKey, type CustomDevice } from '../../lib/customDevices';
import { DEFAULT_LAMPS, isOldLightingWatt, toLamps } from '../../lib/programs';
import { Button } from '../../components/ui/button';
import '../../styles/bento.css';
import './AddFlow.css';

const OTHER_DEVICE_NAME = 'Diğer / Bilinmeyen Tüketim';
const HISTORY_WINDOW = 12; // past bills used for the last-bill hint and the saved device set

const STEP_KEYS = ['bill', 'devices', 'usage', 'result'];
const STEP_ICONS = [ReceiptText, Plug, Clock, ChartPie];

export function AddFlow() {
  const navigate = useNavigate();
  const { t, lang, deviceName } = useI18n();
  const stepLabels = STEP_KEYS.map((key) => t(`add.step.${key}`));
  const [step, setStep] = useState(0);
  const [furthest, setFurthest] = useState(0);
  const prevStepRef = useRef(0);
  const [direction, setDirection] = useState<'forward' | 'back'>('forward');
  const [bill, setBill] = useState<BillStepValue>(() => ({ billTl: 0, ratePerKwh: 3.5, periodMonth: monthKeyOf(new Date()) }));
  const [selectedDevices, setSelectedDevices] = useState<Set<string>>(new Set());
  // Leaving the wizard throws away what was typed, so ask once there is something to lose.
  const [confirmingLeave, setConfirmingLeave] = useState(false);
  const leaveTargetRef = useRef('/');
  const hasInput = bill.billTl > 0 || furthest > 0;

  function askToLeave(to: string) {
    leaveTargetRef.current = to;
    setConfirmingLeave(true);
    window.scrollTo(0, 0);
  }

  // The bottom nav stays on screen during the wizard; its tabs must ask too.
  const hasInputRef = useRef(hasInput);
  useEffect(() => {
    setNavGuard((to) => {
      if (!hasInputRef.current) return false;
      askToLeave(to);
      return true;
    });
    return () => setNavGuard(null);
  }, []);

  function goToStep(next: number) {
    setDirection(next > step ? 'forward' : 'back');
    prevStepRef.current = step;
    setStep(next);
    setFurthest((f) => Math.max(f, next));
    if (next === 2) setUsageIndex(0);
    window.scrollTo(0, 0);
  }

  // The usage step shows one device at a time; the footer button walks through them.
  const [usageIndex, setUsageIndex] = useState(0);
  const [customDevices, setCustomDevices] = useState<CustomDevice[]>([]);
  const customEntries = customDevices.map(customEntry);
  /** The catalogue plus what this household added. */
  const catalog = [...DEVICE_CATALOG, ...customEntries];
  const chosenDevices = catalog.filter((d) => selectedDevices.has(d.key));
  const usageHasNext = step === 2 && usageIndex < chosenDevices.length - 1;

  function forgetUsage(key: string) {
    editedWattsRef.current.delete(key);
    const without = (prev: ReadonlySet<string>) => new Set([...prev].filter((k) => k !== key));
    setCopiedKeys(without);
    setCheckedKeys(without);
  }

  function toggleDevice(key: string) {
    const adding = !selectedDevices.has(key);
    if (!adding) forgetUsage(key);
    setSelectedDevices((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
    // Usage follows the selection: a removed device must not stay in the split, and
    // an always-on one starts at a full week so skipping it still counts it right.
    setUsageByKey((prev) => {
      const next = new Map(prev);
      if (!adding) next.delete(key);
      else if (!next.has(key)) next.set(key, freshUsage(key));
      return next;
    });
  }

  function freshUsage(key: string): DeviceUsage {
    const watt = deviceOverrides.get(key) ?? catalog.find((d) => d.key === key)?.defaultWatt ?? 0;
    const usage = { key, watt, hoursPerWeek: defaultHoursPerWeek(key, bill.periodMonth) };
    return key === 'lighting' ? { ...usage, quantity: DEFAULT_LAMPS } : usage;
  }

  const [usageByKey, setUsageByKey] = useState<Map<string, DeviceUsage>>(new Map());
  const [deviceOverrides, setDeviceOverrides] = useState<Map<string, number>>(new Map());
  /** Devices whose wattage the user changed here: the only ones worth remembering. */
  const editedWattsRef = useRef(new Set<string>());

  // Saved wattages can arrive after a device was already picked.
  useEffect(() => {
    setUsageByKey((prev) => {
      const next = new Map(prev);
      for (const [key, usage] of prev) {
        const watt = deviceOverrides.get(key);
        if (watt !== undefined && !editedWattsRef.current.has(key)) next.set(key, { ...usage, watt });
      }
      return next;
    });
  }, [deviceOverrides]);

  useEffect(() => {
    async function loadOverrides() {
      const { data } = await supabase.from('user_devices').select('device_key, watt').eq('is_custom', false);
      const overrides = new Map<string, number>();
      for (const row of data ?? []) {
        const oldLighting = row.device_key === 'lighting' && isOldLightingWatt(row.watt);
        if (row.device_key && !oldLighting) overrides.set(row.device_key, row.watt);
      }
      setDeviceOverrides(overrides);
    }
    loadOverrides();
    supabase
      .from('user_devices')
      .select('id, custom_name, watt')
      .eq('is_custom', true)
      .order('created_at')
      .then(({ data }) => setCustomDevices((data ?? []).map((row) => ({ id: row.id, name: row.custom_name, watt: row.watt }))));
  }, []);

  async function addCustomDevice(name: string, watt: number): Promise<boolean> {
    const { data: userData } = await supabase.auth.getUser();
    const userId = userData.user?.id;
    if (!userId) return false;
    const { data, error } = await supabase
      .from('user_devices')
      .insert({ user_id: userId, custom_name: name, watt, is_custom: true })
      .select('id')
      .single();
    if (error || !data) return false;
    const key = customKey(data.id);
    setCustomDevices((prev) => [...prev, { id: data.id, name, watt }]);
    setSelectedDevices((prev) => new Set(prev).add(key));
    setUsageByKey((prev) => new Map(prev).set(key, { key, watt, hoursPerWeek: defaultHoursPerWeek(key, bill.periodMonth) }));
    return true;
  }

  async function removeCustomDevice(key: string) {
    const id = customId(key);
    if (!id) return;
    const { error } = await supabase.from('user_devices').delete().eq('id', id);
    if (error) return;
    forgetUsage(key);
    setSelectedDevices((prev) => new Set([...prev].filter((k) => k !== key)));
    setUsageByKey((prev) => new Map([...prev].filter(([k]) => k !== key)));
    setCustomDevices((prev) => prev.filter((d) => d.id !== id));
  }

  const [billHistory, setBillHistory] = useState<{ billTl: number; month: string; items: DeviceUsage[] }[]>([]);
  const [takenMonths, setTakenMonths] = useState<ReadonlySet<string>>(new Set());

  useEffect(() => {
    supabase
      .from('bills')
      .select('period_month')
      .then(({ data }) => {
        const months = (data ?? []).map((b) => monthKeyFromIso(b.period_month)).filter((m): m is string => !!m);
        setTakenMonths(new Set(months));
        // Start on the newest month that is still free (usually this one).
        setBill((b) => {
          let month = b.periodMonth;
          for (let i = 0; i < 3 && months.includes(month); i++) month = shiftMonth(month, -1);
          return months.includes(month) ? b : { ...b, periodMonth: month };
        });
      });
  }, []);

  useEffect(() => {
    async function loadHistory() {
      const { data: bills } = await supabase
        .from('bills')
        .select('id, total_tl, period_month')
        .order('period_month', { ascending: false })
        .limit(HISTORY_WINDOW);

      if (!bills || bills.length === 0) return;

      const { data: items } = await supabase
        .from('bill_items')
        .select('bill_id, device_key, watt, hours_per_week, quantity')
        .in(
          'bill_id',
          bills.map((b) => b.id)
        );

      const itemsByBill = new Map<string, DeviceUsage[]>();
      for (const row of items ?? []) {
        if (!row.device_key) continue; // skip the "other/unknown" pseudo-row from earlier bills
        const list = itemsByBill.get(row.bill_id) ?? [];
        list.push({ key: row.device_key, watt: row.watt, hoursPerWeek: row.hours_per_week, quantity: row.quantity });
        itemsByBill.set(row.bill_id, list);
      }

      setBillHistory(bills.map((b) => ({ billTl: b.total_tl, month: b.period_month, items: itemsByBill.get(b.id) ?? [] })));
    }
    loadHistory();
  }, []);

  // The device set from the most recent bill, offered as a one-tap starting point.
  const savedDevices = billHistory[0]?.items ?? [];
  const [savedChoice, setSavedChoice] = useState<'pending' | 'saved' | 'fresh'>('pending');

  function useSavedDevices() {
    const sanitized = savedDevices.filter((d) => catalog.some((c) => c.key === d.key));
    setSelectedDevices(new Set(sanitized.map((d) => d.key)));
    // Hours and counts come from that bill; the wattage is today's saved or typical one.
    editedWattsRef.current.clear();
    setUsageByKey(new Map(sanitized.map((d) => [d.key, { ...toLamps(d), watt: freshUsage(d.key).watt }])));
    setCopiedKeys(new Set(sanitized.map((d) => d.key)));
    setSavedChoice('saved');
    setCopiedFrom(billHistory[0]?.month ?? null);
    setCheckedKeys(new Set());
    goToStep(2);
    // Open on the first appliance whose copied hours are from another season.
    if (billHistory[0] && seasonOf(billHistory[0].month) !== seasonOf(bill.periodMonth)) {
      const first = catalog.filter((c) => sanitized.some((d) => d.key === c.key)).findIndex((c) => isSeasonal(c.key));
      if (first > 0) setUsageIndex(first);
    }
  }

  function startFreshDevices() {
    setSelectedDevices(new Set());
    setUsageByKey(new Map());
    setSavedChoice('fresh');
    setCopiedFrom(null);
    setCopiedKeys(new Set());
    setCheckedKeys(new Set());
    editedWattsRef.current.clear();
  }

  function updateUsage(key: string, patch: Partial<DeviceUsage>) {
    if (patch.hoursPerWeek !== undefined) confirmUsage(key);
    if (patch.watt !== undefined) editedWattsRef.current.add(key);
    setUsageByKey((prev) => new Map(prev).set(key, { ...(prev.get(key) ?? freshUsage(key)), ...patch }));
  }

  /** The month the hours were copied from, when the saved device set was used. */
  const [copiedFrom, setCopiedFrom] = useState<string | null>(null);
  const [checkedKeys, setCheckedKeys] = useState<ReadonlySet<string>>(new Set());
  /** Devices still carrying hours copied from that month. */
  const [copiedKeys, setCopiedKeys] = useState<ReadonlySet<string>>(new Set());
  const confirmUsage = (key: string) => setCheckedKeys((prev) => new Set(prev).add(key));
  // Hours copied from another season that nobody has looked at yet.
  const staleKeys = new Set(
    copiedFrom && seasonOf(copiedFrom) !== seasonOf(bill.periodMonth)
      ? [...selectedDevices].filter((key) => copiedKeys.has(key) && isSeasonal(key) && !checkedKeys.has(key))
      : []
  );

  // Another bill month can mean another season: untouched typical hours follow it.
  useEffect(() => {
    setUsageByKey((prev) => {
      const next = new Map(prev);
      for (const [key, usage] of prev) {
        if (isSeasonal(key) && !copiedKeys.has(key) && !checkedKeys.has(key)) {
          next.set(key, { ...usage, hoursPerWeek: defaultHoursPerWeek(key, bill.periodMonth) });
        }
      }
      return next;
    });
  }, [bill.periodMonth]);

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  hasInputRef.current = hasInput && !saved;

  // Best-effort: asks Claude for a short savings tip about the priciest device and stores it on
  // the bill once ready. Never blocks or fails the save — a missing tip just means no tip shown.
  async function generateTip(billId: string, result: CalcResult, devices: DeviceUsage[]) {
    // Catalogue appliances only: a household's own wording never goes into the prompt.
    const top = [...result.items].filter((it) => it.calibratedTl > 0 && !customId(it.key)).sort((a, b) => b.calibratedTl - a.calibratedTl)[0];
    if (!top) return;

    const catalogEntry = DEVICE_CATALOG.find((d) => d.key === top.key);
    const usage = devices.find((d) => d.key === top.key);
    if (!catalogEntry || !usage) return;

    const { data: sessionData } = await supabase.auth.getSession();
    const accessToken = sessionData.session?.access_token;
    if (!accessToken) return;

    const res = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/functions/v1/suggest-tip`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({
        deviceName: deviceName(catalogEntry.key, catalogEntry.name),
        lang,
        watt: usage.watt,
        hoursPerWeek: usage.hoursPerWeek,
        calibratedTl: top.calibratedTl,
        pctShare: top.pctShare,
      }),
    });
    if (!res.ok) return;
    const json = await res.json();
    if (!json.tip) return;

    await supabase.from('bills').update({ ai_tip: json.tip }).eq('id', billId);
  }

  async function saveBill() {
    setSaving(true);
    setSaveError(null);

    const { data: userData } = await supabase.auth.getUser();
    const userId = userData.user?.id;
    if (!userId) {
      setSaveError(t('add.sessionMissing'));
      setSaving(false);
      return;
    }

    const devices = Array.from(usageByKey.values());
    const result = calculateBreakdown(devices, { billTl: bill.billTl, ratePerKwh: bill.ratePerKwh, kwh: bill.kwh, periodDays: bill.periodDays });

    const { data: billRow, error: billError } = await supabase
      .from('bills')
      .insert({
        user_id: userId,
        period_month: bill.periodMonth,
        total_tl: bill.billTl,
        // Store the all-in rate actually paid so history/learning stay consistent with the split.
        rate_tl_per_kwh: result.effectiveRate > 0 ? result.effectiveRate : bill.ratePerKwh,
        // Only what the bill actually said: a kWh worked out from the unit price can't be compared.
        kwh: bill.kwh ?? null,
        period_days: bill.periodDays && bill.periodDays >= 20 && bill.periodDays <= 45 ? bill.periodDays : null,
      })
      .select()
      .single();

    if (billError || !billRow) {
      // 23505 = unique (user_id, period_month): a bill for this month already exists.
      setSaveError(t(billError?.code === '23505' ? 'add.monthTakenError' : 'add.saveBillError'));
      setSaving(false);
      return;
    }

    const catalogByKey = new Map(catalog.map((d) => [d.key, d]));
    const itemRows: {
      bill_id: string;
      device_key: string | null;
      device_name: string;
      watt: number;
      hours_per_week: number;
      quantity: number;
      monthly_kwh_raw: number;
      calibrated_tl: number;
      pct_share: number;
    }[] = result.items.map((item) => ({
      bill_id: billRow.id,
      device_key: item.key,
      device_name: catalogByKey.get(item.key)?.name ?? item.key,
      watt: devices.find((d) => d.key === item.key)!.watt,
      hours_per_week: devices.find((d) => d.key === item.key)!.hoursPerWeek,
      quantity: devices.find((d) => d.key === item.key)!.quantity ?? 1,
      monthly_kwh_raw: item.monthlyKwhRaw,
      calibrated_tl: item.calibratedTl,
      pct_share: item.pctShare,
    }));

    if (result.otherTl > 1) {
      itemRows.push({
        bill_id: billRow.id,
        device_key: null,
        device_name: OTHER_DEVICE_NAME,
        watt: 0,
        hours_per_week: 0,
        quantity: 1,
        monthly_kwh_raw: result.otherKwh,
        calibrated_tl: result.otherTl,
        pct_share: result.otherPct,
      });
    }

    const { error: itemsError } = await supabase.from('bill_items').insert(itemRows);

    if (itemsError) {
      // A bill without its breakdown would keep the month taken and block a retry.
      await supabase.from('bills').delete().eq('id', billRow.id);
      setSaving(false);
      setSaveError(t('add.saveItemsError'));
      return;
    }

    // Remember any watt values the user edited so the next Add flow starts from them.
    const overrideRows = devices
      .filter((d) => editedWattsRef.current.has(d.key) && !customId(d.key) && d.watt > 0 && d.watt !== (deviceOverrides.get(d.key) ?? catalogByKey.get(d.key)?.defaultWatt))
      .map((d) => ({ user_id: userId, device_key: d.key, watt: d.watt, is_custom: false }));

    if (overrideRows.length > 0) {
      await supabase.from('user_devices').upsert(overrideRows, { onConflict: 'user_id,device_key' });
    }

    // Own appliances remember a changed wattage on their own row.
    for (const d of devices) {
      const id = customId(d.key);
      if (id && editedWattsRef.current.has(d.key) && d.watt > 0 && d.watt !== catalogByKey.get(d.key)?.defaultWatt) {
        await supabase.from('user_devices').update({ watt: d.watt }).eq('id', id);
      }
    }

    generateTip(billRow.id, result, devices).catch(() => {});
    requestInterstitial('bill-add').catch(() => {});

    setSaving(false);
    setSaved(true);
    setTimeout(() => navigate('/'), 1100);
  }

  // Say why "Next" is greyed out instead of leaving a dead button.
  const dockHint =
    (step === 0 || step === 3) && bill.billTl <= 0 ? t('add.hintAmount')
    : (step === 1 || step === 3) && selectedDevices.size === 0 ? t('add.hintDevices')
    : null;

  // The step tabs can reach the result again after the amount or devices were cleared.
  const canSave = bill.billTl > 0 && selectedDevices.size > 0 && !takenMonths.has(bill.periodMonth);

  if (saved) {
    return (
      <div className="add-shell add-success">
        <div className="add-success-icon">
          <CheckCircle2 size={56} strokeWidth={1.6} />
        </div>
        <h2 className="display">{t('add.savedTitle')}</h2>
        <p className="add-success-sub">{t('add.savedSub')}</p>
      </div>
    );
  }

  return (
    <div className="add-shell">
      <p aria-live="polite" className="sr-only">
        {t('add.stepOf', { n: step + 1, total: stepLabels.length, label: stepLabels[step] })}
      </p>
      <div className="add-top">
        <button
          type="button"
          className="add-round-btn"
          aria-label={step > 0 ? t('add.back') : t('add.cancel')}
          onClick={() => {
            if (step > 0) goToStep(step - 1);
            else if (hasInput) askToLeave('/');
            else navigate('/');
          }}
        >
          {step > 0 ? <ArrowLeft size={20} strokeWidth={2} /> : <X size={20} strokeWidth={2} />}
        </button>
        <div
          className="add-steps"
          role="tablist"
          aria-label={t('add.steps')}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') {
              const next = Math.min(step + 1, furthest);
              if (next !== step) goToStep(next);
            } else if (e.key === 'ArrowLeft' && step > 0) {
              goToStep(step - 1);
            }
          }}
        >
          {stepLabels.map((label, i) => {
            const Icon = STEP_ICONS[i];
            return (
              <button
                key={i}
                type="button"
                role="tab"
                aria-selected={i === step}
                aria-label={t('add.stepAria', { n: i + 1, label })}
                disabled={i > furthest}
                className={'add-node' + (i < step ? ' done' : i === step ? ' active' : '')}
                onClick={() => i !== step && goToStep(i)}
              >
                <Icon size={19} strokeWidth={2} />
              </button>
            );
          })}
        </div>
      </div>
      {confirmingLeave && (
        <div className="add-leave" role="alertdialog" aria-labelledby="addLeaveText">
          <p id="addLeaveText">{t('add.leaveWarning')}</p>
          <div className="add-leave-actions">
            <button type="button" className="add-leave-stay" autoFocus onClick={() => setConfirmingLeave(false)}>
              {t('add.leaveStay')}
            </button>
            <button type="button" className="add-leave-go" onClick={() => { setNavGuard(null); navigate(leaveTargetRef.current); }}>
              {t('add.leaveGo')}
            </button>
          </div>
        </div>
      )}
      <header className="add-head">
        <span>{t('add.eyebrow', { n: step + 1, total: stepLabels.length })}</span>
        <h1>{t(`add.title.${STEP_KEYS[step]}`)}</h1>
      </header>
      <div>
        <div key={step} className={'add-step-anim ' + (direction === 'forward' ? 'from-right' : 'from-left')}>
          {step === 0 && (
            <BillStep value={bill} onChange={setBill} takenMonths={takenMonths} pastTotals={billHistory.map((b) => b.billTl)} />
          )}
          {step === 1 && <DevicesStep
              selected={selectedDevices}
              onToggle={toggleDevice}
              custom={customEntries}
              onAddCustom={addCustomDevice}
              onRemoveCustom={removeCustomDevice}
              wattOverrides={deviceOverrides}
              savedKeys={savedChoice === 'pending' ? savedDevices.map((d) => d.key) : []}
              onUseSaved={useSavedDevices}
              onStartFresh={startFreshDevices}
            />}
          {step === 2 && (
            <UsageStep
              devices={chosenDevices}
              index={usageIndex}
              onIndexChange={setUsageIndex}
              usageByKey={usageByKey}
              overridesByKey={deviceOverrides}
              onChange={updateUsage}
              staleKeys={staleKeys}
              copiedFrom={copiedFrom}
              onConfirm={confirmUsage}
            />
          )}
          {step === 3 && (
            <ResultStep
              billTl={bill.billTl}
              ratePerKwh={bill.ratePerKwh}
              kwh={bill.kwh}
              periodDays={bill.periodDays}
              devices={Array.from(usageByKey.values())}
              selectedKeys={selectedDevices}
              staleKeys={staleKeys}
              extraDevices={customEntries}
              onAddDevice={(key) => {
                toggleDevice(key);
                goToStep(1);
              }}
            />
          )}
        </div>
      </div>
      {saveError && <p className="form-error">{saveError}</p>}
      <div className="add-dock">
        {dockHint && <p className="add-dock-hint" aria-live="polite">{dockHint}</p>}
        <div className="add-dock-row">
        {usageHasNext && (
          <button type="button" className="add-skip" onClick={() => goToStep(3)}>
            {t('add.toResult')}
          </button>
        )}
        {step < stepLabels.length - 1 ? (
          <Button
            type="button"
            size="lg"
            className="add-cta"
            disabled={(step === 0 && (bill.billTl <= 0 || takenMonths.has(bill.periodMonth))) || (step === 1 && selectedDevices.size === 0)}
            onClick={() => (usageHasNext ? setUsageIndex(usageIndex + 1) : goToStep(step + 1))}
          >
            {usageHasNext ? t('add.nextDevice') : t('add.next')}
            {step === 1 && selectedDevices.size > 0 && (
              <span className="add-cta-count" aria-label={t('devices.selectedCount', { n: selectedDevices.size })}>{selectedDevices.size}</span>
            )}
            <ArrowRight size={19} strokeWidth={2.4} />
          </Button>
        ) : (
          <Button type="button" size="lg" className="add-cta" disabled={saving || !canSave} onClick={saveBill}>
            <Check size={19} strokeWidth={2.6} />
            {saving ? t('add.saving') : t('add.save')}
          </Button>
        )}
        </div>
      </div>
    </div>
  );
}
