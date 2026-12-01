'use client';

import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Copy, Send } from 'lucide-react';
import { toast } from 'sonner';
import type { AppRole } from '@/lib/types/auth';

const EQUIPMENT_TYPES = [
  'Dry Van 53\'', 'Reefer 53\'', 'Flatbed 48\'', 'Step Deck', 'Box Truck',
  'Hotshot', 'Sprinter Van', 'Power Only', 'Conestoga', 'Other',
];

interface Props {
  clients: { id: string; company_legal_name: string }[];
  userRole: AppRole;
}

interface CalcInputs {
  clientId: string;
  broker: string;
  equipment: string;
  origin: string;
  destination: string;
  pickupDate: string;
  linehaul: string;
  fuelSurcharge: string;
  accessories: string;
  loadedMiles: string;
  deadheadMiles: string;
  tripDays: string;
  dieselPrice: string;
  truckMpg: string;
  tolls: string;
  driverPay: string;
  dispatchFeePercent: string;
  factoringFeePercent: string;
  fixedCostPerDay: string;
  other: string;
  targetPerTotalMile: string;
}

const defaults: CalcInputs = {
  clientId: '',
  broker: '',
  equipment: '',
  origin: '',
  destination: '',
  pickupDate: '',
  linehaul: '',
  fuelSurcharge: '0',
  accessories: '0',
  loadedMiles: '',
  deadheadMiles: '0',
  tripDays: '1',
  dieselPrice: '3.89',
  truckMpg: '6.5',
  tolls: '0',
  driverPay: '0',
  dispatchFeePercent: '8',
  factoringFeePercent: '3',
  fixedCostPerDay: '150',
  other: '0',
  targetPerTotalMile: '2.50',
};

function num(v: string): number {
  return parseFloat(v) || 0;
}

function money(v: number): string {
  return `$${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function computeEstimate(inputs: CalcInputs) {
  const linehaul = num(inputs.linehaul);
  const fuelSurcharge = num(inputs.fuelSurcharge);
  const accessories = num(inputs.accessories);
  const grossRevenue = linehaul + fuelSurcharge + accessories;

  const loadedMiles = num(inputs.loadedMiles);
  const deadheadMiles = num(inputs.deadheadMiles);
  const totalMiles = loadedMiles + deadheadMiles;
  const tripDays = num(inputs.tripDays) || 1;

  const dieselPrice = num(inputs.dieselPrice);
  const truckMpg = num(inputs.truckMpg) || 1;
  const fuelCost = totalMiles > 0 ? (totalMiles / truckMpg) * dieselPrice : 0;
  const tolls = num(inputs.tolls);
  const driverPayPerMile = num(inputs.driverPay);
  const driverPayTotal = driverPayPerMile > 0 ? driverPayPerMile * loadedMiles : 0;
  const dispatchFee = grossRevenue * (num(inputs.dispatchFeePercent) / 100);
  const factoringFee = grossRevenue * (num(inputs.factoringFeePercent) / 100);
  const fixedCosts = num(inputs.fixedCostPerDay) * tripDays;
  const otherCosts = num(inputs.other);

  const totalCosts = fuelCost + tolls + driverPayTotal + dispatchFee + factoringFee + fixedCosts + otherCosts;
  const netToCarrier = grossRevenue - totalCosts;

  const fuelGallons = totalMiles > 0 ? totalMiles / truckMpg : 0;

  const ratePerLoadedMile = loadedMiles > 0 ? grossRevenue / loadedMiles : 0;
  const ratePerTotalMile = totalMiles > 0 ? grossRevenue / totalMiles : 0;
  const costPerTotalMile = totalMiles > 0 ? totalCosts / totalMiles : 0;
  const netPerTotalMile = totalMiles > 0 ? netToCarrier / totalMiles : 0;

  const breakEvenRate = totalMiles > 0 ? totalCosts / (loadedMiles || 1) : 0;
  const targetPerMile = num(inputs.targetPerTotalMile);
  // Rate needed so net/total mi = target
  const rateToHitTargetCalc = totalMiles > 0 ? totalCosts + targetPerMile * totalMiles : 0;

  const keptPercent = grossRevenue > 0 ? (netToCarrier / grossRevenue) * 100 : 0;
  const costsPercent = grossRevenue > 0 ? (totalCosts / grossRevenue) * 100 : 0;

  return {
    grossRevenue,
    fuelCost,
    fuelGallons,
    tolls,
    driverPayTotal,
    dispatchFee,
    factoringFee,
    fixedCosts,
    otherCosts,
    totalCosts,
    netToCarrier,
    ratePerLoadedMile,
    ratePerTotalMile,
    costPerTotalMile,
    netPerTotalMile,
    breakEvenRate,
    rateToHitTarget: rateToHitTargetCalc,
    keptPercent,
    costsPercent,
    totalMiles,
    loadedMiles,
    deadheadMiles,
    tripDays,
  };
}

export function LoadCalculator({ clients, userRole }: Props) {
  const isAdmin = userRole === 'admin';
  const [inputs, setInputs] = useState<CalcInputs>(defaults);

  function set(field: keyof CalcInputs, value: string) {
    setInputs((prev) => ({ ...prev, [field]: value }));
  }

  const est = computeEstimate(inputs);
  const selectedClient = clients.find((c) => c.id === inputs.clientId);

  const targetPerMile = num(inputs.targetPerTotalMile);
  const isNegotiate = est.netPerTotalMile < targetPerMile && est.grossRevenue > 0;
  const counterRate = est.rateToHitTarget;

  function buildSummaryText() {
    if (!inputs.origin || !inputs.destination || !inputs.loadedMiles) return '';
    const clientName = selectedClient?.company_legal_name ?? 'the carrier';
    return `${inputs.origin} → ${inputs.destination} · ${inputs.equipment || 'TBD'} · pickup ${inputs.pickupDate || 'TBD'}. ` +
      `Pays ${money(est.grossRevenue)} for ${est.loadedMiles.toLocaleString()} loaded miles (${money(est.ratePerLoadedMile)}/mi). ` +
      `With ${est.deadheadMiles} deadhead miles, fuel, fees and fixed costs, ${clientName} keeps about ` +
      `${money(est.netToCarrier)}, or ${money(est.netPerTotalMile)} per mile driven.`;
  }

  function handleCopy() {
    const text = buildSummaryText();
    if (!text) { toast.error('Fill in origin, destination, and miles first'); return; }
    navigator.clipboard.writeText(text);
    toast.success('Copied to clipboard');
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Load Calculator</h1>
          <p className="text-sm text-muted-foreground">Price a load before you book it. The estimate updates as you type.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setInputs(defaults)}>Reset to client defaults</Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-6">
        {/* Left column — Inputs */}
        <div className="space-y-6">
          {/* Load Details */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Load details</CardTitle>
                <span className="text-xs text-muted-foreground">Paste from the load board or rate con</span>
              </div>
            </CardHeader>
            <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>Client (carrier)</Label>
                <Select value={inputs.clientId} onValueChange={(v) => set('clientId', v ?? '')}>
                  <SelectTrigger><SelectValue placeholder="Select client" /></SelectTrigger>
                  <SelectContent>
                    {clients.map((c) => (
                      <SelectItem key={c.id} value={c.id}>{c.company_legal_name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Broker</Label>
                <Input value={inputs.broker} onChange={(e) => set('broker', e.target.value)} placeholder="e.g. Summit Freight" />
              </div>
              <div className="space-y-2">
                <Label>Equipment</Label>
                <Select value={inputs.equipment} onValueChange={(v) => set('equipment', v ?? '')}>
                  <SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger>
                  <SelectContent>
                    {EQUIPMENT_TYPES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Origin</Label>
                <Input value={inputs.origin} onChange={(e) => set('origin', e.target.value)} placeholder="Charlotte, NC" />
              </div>
              <div className="space-y-2">
                <Label>Destination</Label>
                <Input value={inputs.destination} onChange={(e) => set('destination', e.target.value)} placeholder="Dallas, TX" />
              </div>
              <div className="space-y-2">
                <Label>Pickup</Label>
                <Input value={inputs.pickupDate} onChange={(e) => set('pickupDate', e.target.value)} placeholder="Wed, Dec 2" />
              </div>
            </CardContent>
          </Card>

          {/* Freight & Miles */}
          {isAdmin && (
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">Freight & miles</CardTitle>
                  <span className="text-xs text-muted-foreground">What the load pays and how far it goes</span>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label>Linehaul rate ($)</Label>
                    <Input type="number" step="0.01" value={inputs.linehaul} onChange={(e) => set('linehaul', e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label>Fuel surcharge ($)</Label>
                    <Input type="number" step="0.01" value={inputs.fuelSurcharge} onChange={(e) => set('fuelSurcharge', e.target.value)} />
                    <span className="text-[11px] text-muted-foreground">If paid separately</span>
                  </div>
                  <div className="space-y-2">
                    <Label>Accessories ($)</Label>
                    <Input type="number" step="0.01" value={inputs.accessories} onChange={(e) => set('accessories', e.target.value)} />
                    <span className="text-[11px] text-muted-foreground">Detention, stop-off, lumper paid back</span>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label>Loaded miles</Label>
                    <Input type="number" value={inputs.loadedMiles} onChange={(e) => set('loadedMiles', e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label>Deadhead miles</Label>
                    <Input type="number" value={inputs.deadheadMiles} onChange={(e) => set('deadheadMiles', e.target.value)} />
                    <span className="text-[11px] text-muted-foreground">Empty miles to pickup</span>
                  </div>
                  <div className="space-y-2">
                    <Label>Trip days</Label>
                    <Input type="number" value={inputs.tripDays} onChange={(e) => set('tripDays', e.target.value)} />
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Expenses */}
          {isAdmin && (
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">Expenses</CardTitle>
                  <span className="text-xs text-muted-foreground">Defaults come from the client&apos;s profile</span>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label>Diesel ($/gal)</Label>
                    <Input type="number" step="0.01" value={inputs.dieselPrice} onChange={(e) => set('dieselPrice', e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label>Truck MPG</Label>
                    <Input type="number" step="0.1" value={inputs.truckMpg} onChange={(e) => set('truckMpg', e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label>Tolls ($)</Label>
                    <Input type="number" step="0.01" value={inputs.tolls} onChange={(e) => set('tolls', e.target.value)} />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label>Driver pay ($/mi)</Label>
                    <Input type="number" step="0.01" value={inputs.driverPay} onChange={(e) => set('driverPay', e.target.value)} />
                    <span className="text-[11px] text-muted-foreground">0 if the owner drives</span>
                  </div>
                  <div className="space-y-2">
                    <Label>Dispatch fee (%)</Label>
                    <Input type="number" step="0.01" value={inputs.dispatchFeePercent} onChange={(e) => set('dispatchFeePercent', e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label>Factoring fee (%)</Label>
                    <Input type="number" step="0.01" value={inputs.factoringFeePercent} onChange={(e) => set('factoringFeePercent', e.target.value)} />
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label>Fixed cost ($/day)</Label>
                    <Input type="number" step="0.01" value={inputs.fixedCostPerDay} onChange={(e) => set('fixedCostPerDay', e.target.value)} />
                    <span className="text-[11px] text-muted-foreground">Truck note, insurance, permits</span>
                  </div>
                  <div className="space-y-2">
                    <Label>Other ($)</Label>
                    <Input type="number" step="0.01" value={inputs.other} onChange={(e) => set('other', e.target.value)} />
                    <span className="text-[11px] text-muted-foreground">Parking, scale, meals</span>
                  </div>
                  <div className="space-y-2">
                    <Label>Target ($/total mi)</Label>
                    <Input type="number" step="0.01" value={inputs.targetPerTotalMile} onChange={(e) => set('targetPerTotalMile', e.target.value)} />
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right column — Estimate (admin only) */}
        {isAdmin && (
          <div className="space-y-6">
            {/* Estimate Card */}
            <Card className="bg-[#0F1B2D] text-white border-0">
              <CardContent className="pt-6 space-y-4">
                <div>
                  <p className="text-sm text-white/60">Estimated net to carrier</p>
                  <p className="text-4xl font-bold tracking-tight">{money(est.netToCarrier)}</p>
                  {est.grossRevenue > 0 && (
                    <div className="mt-1">
                      {isNegotiate ? (
                        <Badge className="bg-[#C41E3A] text-white text-[10px]">
                          Negotiate
                        </Badge>
                      ) : (
                        <Badge className="bg-green-600 text-white text-[10px]">
                          Good deal
                        </Badge>
                      )}
                      {isNegotiate && (
                        <span className="text-xs text-white/60 ml-2">
                          Counter at {money(counterRate)} to hit {money(targetPerMile)}/mi.
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {/* Progress bar */}
                {est.grossRevenue > 0 && (
                  <div>
                    <div className="flex h-3 rounded-full overflow-hidden bg-white/10">
                      <div
                        className="bg-green-500 transition-all"
                        style={{ width: `${Math.max(0, Math.min(100, est.keptPercent))}%` }}
                      />
                      <div
                        className="bg-[#C41E3A] transition-all"
                        style={{ width: `${Math.max(0, Math.min(100, est.costsPercent))}%` }}
                      />
                    </div>
                    <div className="flex justify-between mt-1 text-[11px] text-white/50">
                      <span>Kept: {est.keptPercent.toFixed(1)}%</span>
                      <span>Costs: {est.costsPercent.toFixed(1)}%</span>
                    </div>
                  </div>
                )}

                {/* Breakdown */}
                <div className="space-y-1.5 text-sm">
                  <Row label="Gross revenue" value={money(est.grossRevenue)} bold />
                  <Row label={`Fuel · ${Math.round(est.fuelGallons)} gal`} value={`-${money(est.fuelCost)}`} />
                  <Row label="Tolls" value={`-${money(est.tolls)}`} />
                  <Row label="Driver pay" value={`-${money(est.driverPayTotal)}`} />
                  <Row label="Dispatch fee (Manifest)" value={`-${money(est.dispatchFee)}`} />
                  <Row label="Factoring fee" value={`-${money(est.factoringFee)}`} />
                  <Row label={`Fixed costs · ${est.tripDays} day${est.tripDays !== 1 ? 's' : ''}`} value={`-${money(est.fixedCosts)}`} />
                  <Row label="Other" value={`-${money(est.otherCosts)}`} />
                  <div className="border-t border-white/20 pt-1.5">
                    <Row label="Total costs" value={money(est.totalCosts)} bold />
                  </div>
                </div>

                {/* Metrics grid */}
                <div className="grid grid-cols-2 gap-3 pt-2">
                  <Metric label="Rate / loaded mi" value={money(est.ratePerLoadedMile)} />
                  <Metric label="Rate / total mi" value={money(est.ratePerTotalMile)} />
                  <Metric label="Cost / total mi" value={money(est.costPerTotalMile)} />
                  <Metric label="Net / total mi" value={money(est.netPerTotalMile)} />
                  <Metric label="Break-even rate" value={money(est.breakEvenRate)} />
                  <Metric label="Rate to hit target" value={money(est.rateToHitTarget)} />
                </div>
              </CardContent>
            </Card>

            {/* Client Summary */}
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">Client summary</CardTitle>
                  <span className="text-xs text-muted-foreground">What the carrier sees</span>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {buildSummaryText() || 'Fill in origin, destination, and miles to generate a summary.'}
                </p>
                <div className="flex gap-3">
                  <Button variant="outline" className="flex-1" onClick={handleCopy}>
                    <Copy className="h-4 w-4 mr-2" />Copy text
                  </Button>
                  <Button className="flex-1 bg-[#C41E3A] hover:bg-[#A51830] text-white" disabled>
                    <Send className="h-4 w-4 mr-2" />Send to client
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className={`flex justify-between ${bold ? 'font-semibold' : 'text-white/80'}`}>
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md bg-white/5 px-3 py-2">
      <p className="text-[11px] text-white/50">{label}</p>
      <p className="text-sm font-semibold">{value}</p>
    </div>
  );
}