'use client';

import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Truck,
  Package,
  MapPin,
  Users,
  AlertCircle,
  CheckCircle2,
  FileText,
  Upload,
  DollarSign,
  Calculator,
  Plus,
  CircleDot,
} from 'lucide-react';
import type { AppRole } from '@/lib/types/auth';

interface ScheduleStop {
  time: string;
  type: 'pickup' | 'delivery';
  loadNumber: string;
  location: string;
  driver: string;
  status: string;
  loadId: string;
}

interface DriverBoardRow {
  id: string;
  name: string;
  company: string;
  status: string;
  currentLoad: string | null;
  currentLoadRoute: string | null;
  loadId: string | null;
  emptyAt: string | null;
  needsLoad: boolean;
}

interface AttentionItem {
  icon: string;
  title: string;
  subtitle: string;
  action: string;
  href: string;
}

interface MonthlyStats {
  loadsDelivered: number;
  grossRevenue: number;
  avgRatePerMile: number;
  dispatchFees: number;
  onTimePercent: number;
  revenueGoal: number;
}

interface RecentWin {
  title: string;
  subtitle: string;
  date: string;
}

interface AdminDashboardProps {
  userName: string;
  userRole: AppRole;
  stats: {
    activeClients: number;
    inactiveClients: number;
    loadsInTransit: number;
    pickupsToday: number;
    pickupsComplete: number;
    deliveriesToday: number;
    deliveriesComplete: number;
    driversNeedingLoad: number;
    needsAttention: number;
  };
  scheduleStops: ScheduleStop[];
  driverBoard: DriverBoardRow[];
  attentionItems: AttentionItem[];
  monthlyStats: MonthlyStats | null;
  recentWins: RecentWin[];
}

function money(v: number): string {
  return `$${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function moneyShort(v: number): string {
  return `$${v.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
}

const greeting = () => {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
};

const driverStatusColor: Record<string, string> = {
  'In transit': 'bg-[#C41E3A]/10 text-[#C41E3A]',
  'To pickup': 'bg-yellow-100 text-yellow-700',
  'At pickup': 'bg-yellow-100 text-yellow-700',
  'Loaded': 'bg-orange-100 text-orange-700',
  'At delivery': 'bg-green-100 text-green-700',
  'Deadhead': 'bg-red-100 text-red-700',
  'Running late': 'bg-red-100 text-red-700',
  'Scheduled': 'bg-blue-100 text-blue-800',
  'Off duty': 'bg-gray-100 text-gray-500',
};

function scheduleStatusLabel(stop: ScheduleStop): { label: string; color: string } {
  if (stop.type === 'delivery' && ['delivered', 'completed'].includes(stop.status))
    return { label: 'Complete', color: 'bg-green-100 text-green-700' };
  if (stop.type === 'pickup' && ['loaded', 'in_transit', 'at_delivery', 'delivered', 'completed'].includes(stop.status))
    return { label: 'Complete', color: 'bg-green-100 text-green-700' };
  if (['in_transit', 'en_route_pickup'].includes(stop.status))
    return { label: 'On time', color: 'bg-blue-100 text-blue-800' };
  if (stop.status === 'at_pickup' || stop.status === 'at_delivery')
    return { label: 'On time', color: 'bg-blue-100 text-blue-800' };
  return { label: 'Scheduled', color: 'bg-gray-100 text-gray-600' };
}

const attentionIconMap: Record<string, React.ReactNode> = {
  file: <FileText className="h-4 w-4 text-blue-500" />,
  users: <Users className="h-4 w-4 text-orange-500" />,
  upload: <Upload className="h-4 w-4 text-purple-500" />,
  dollar: <DollarSign className="h-4 w-4 text-red-500" />,
  alert: <AlertCircle className="h-4 w-4 text-yellow-500" />,
};

export function AdminDashboard({
  userName,
  userRole,
  stats,
  scheduleStops,
  driverBoard,
  attentionItems,
  monthlyStats,
  recentWins,
}: AdminDashboardProps) {
  const isAdmin = userRole === 'admin';
  const today = new Date();
  const dateStr = today.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const uniqueDrivers = new Set(scheduleStops.map((s) => s.driver).filter((d) => d !== '—'));
  const monthName = today.toLocaleDateString('en-US', { month: 'long' });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{greeting()}, {userName}</h1>
          <p className="text-sm text-muted-foreground">
            {dateStr} &middot; Here&apos;s the day ahead and how things are going.
          </p>
        </div>
        <div className="flex gap-2">
          {isAdmin && (
            <Link href="/calculator">
              <Button variant="outline" size="sm">
                <Calculator className="h-4 w-4 mr-2" />Price a load
              </Button>
            </Link>
          )}
          <Link href="/dispatch/loads/new">
            <Button size="sm" className="bg-[#C41E3A] hover:bg-[#A51830] text-white">
              <Plus className="h-4 w-4 mr-2" />New load
            </Button>
          </Link>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
        <StatCard
          title="Loads in transit"
          value={stats.loadsInTransit}
          icon={<Truck className="h-5 w-5" />}
        />
        <StatCard
          title="Pickups today"
          value={stats.pickupsToday}
          icon={<Package className="h-5 w-5" />}
          subtitle={`${stats.pickupsComplete} complete · ${stats.pickupsToday - stats.pickupsComplete} to go`}
        />
        <StatCard
          title="Deliveries today"
          value={stats.deliveriesToday}
          icon={<MapPin className="h-5 w-5" />}
          subtitle={`${stats.deliveriesComplete} complete · ${stats.deliveriesToday - stats.deliveriesComplete} to go`}
        />
        <StatCard
          title="Drivers needing a load"
          value={stats.driversNeedingLoad}
          icon={<Users className="h-5 w-5" />}
          variant={stats.driversNeedingLoad > 0 ? 'warning' : 'default'}
        />
        <StatCard
          title="Needs attention"
          value={stats.needsAttention}
          icon={<AlertCircle className="h-5 w-5" />}
          variant={stats.needsAttention > 0 ? 'danger' : 'default'}
        />
      </div>

      {/* Active clients (smaller card) */}
      <div className="w-fit">
        <Card>
          <CardContent className="pt-4 pb-3 px-5">
            <p className="text-xs text-muted-foreground">Active clients</p>
            <p className="text-2xl font-bold">{stats.activeClients}</p>
            <p className="text-xs text-muted-foreground">{stats.inactiveClients} inactive</p>
          </CardContent>
        </Card>
      </div>

      {/* Main content grid */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-6">
        {/* Left column */}
        <div className="space-y-6">
          {/* Today's Schedule */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Today&apos;s schedule</CardTitle>
                <span className="text-xs text-muted-foreground">
                  {scheduleStops.length} stop{scheduleStops.length !== 1 ? 's' : ''} &middot; {uniqueDrivers.size} driver{uniqueDrivers.size !== 1 ? 's' : ''}
                </span>
              </div>
            </CardHeader>
            <CardContent>
              {scheduleStops.length === 0 ? (
                <p className="text-sm text-muted-foreground py-6 text-center">No stops scheduled today</p>
              ) : (
                <div className="space-y-0">
                  {scheduleStops.map((stop, i) => {
                    const { label, color } = scheduleStatusLabel(stop);
                    return (
                      <div key={`${stop.loadId}-${stop.type}`} className={`flex items-center gap-4 py-3 ${i > 0 ? 'border-t' : ''}`}>
                        <span className="text-sm text-muted-foreground w-16 shrink-0 text-right">
                          {stop.time || '—'}
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          <CircleDot className={`h-3.5 w-3.5 ${stop.type === 'delivery' ? 'text-green-500' : 'text-blue-500'}`} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <Link href={`/dispatch/loads/${stop.loadId}`} className="hover:underline">
                            <span className="text-sm font-medium">
                              {stop.type === 'pickup' ? 'Pickup' : 'Delivery'} &middot; {stop.loadNumber} &middot; {stop.location}
                            </span>
                          </Link>
                          <p className="text-xs text-muted-foreground">{stop.driver}</p>
                        </div>
                        <Badge variant="secondary" className={`${color} text-xs`}>{label}</Badge>
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Driver Board */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Driver board</CardTitle>
                <span className="text-xs text-muted-foreground">
                  Plan the next load before they&apos;re empty
                </span>
              </div>
            </CardHeader>
            <CardContent>
              {driverBoard.length === 0 ? (
                <p className="text-sm text-muted-foreground py-6 text-center">No active drivers</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b text-left text-xs text-muted-foreground">
                        <th className="pb-2 font-medium">Driver</th>
                        <th className="pb-2 font-medium">Status</th>
                        <th className="pb-2 font-medium">Current load</th>
                        <th className="pb-2 font-medium">Empty at</th>
                        <th className="pb-2 font-medium">Next load</th>
                      </tr>
                    </thead>
                    <tbody>
                      {driverBoard.map((row) => (
                        <tr key={row.id} className="border-b last:border-0">
                          <td className="py-2.5">
                            <p className="font-medium">{row.name}</p>
                            <p className="text-xs text-muted-foreground">{row.company}</p>
                          </td>
                          <td className="py-2.5">
                            <Badge variant="secondary" className={`text-xs ${driverStatusColor[row.status] ?? 'bg-gray-100 text-gray-500'}`}>
                              {row.status}
                            </Badge>
                          </td>
                          <td className="py-2.5">
                            {row.currentLoad ? (
                              <div>
                                <Link href={`/dispatch/loads/${row.loadId}`} className="font-mono text-xs hover:underline">
                                  {row.currentLoad}
                                </Link>
                                <p className="text-xs text-muted-foreground">{row.currentLoadRoute}</p>
                              </div>
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </td>
                          <td className="py-2.5 text-xs text-muted-foreground">
                            {row.emptyAt ? new Date(row.emptyAt + 'T00:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '—'}
                          </td>
                          <td className="py-2.5">
                            {row.needsLoad ? (
                              <Badge variant="secondary" className="bg-[#C41E3A]/10 text-[#C41E3A] text-xs">
                                Needs load
                              </Badge>
                            ) : (
                              <span className="text-xs text-muted-foreground">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Right column */}
        <div className="space-y-6">
          {/* Needs Attention */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Needs attention</CardTitle>
                <span className="text-xs text-muted-foreground">{attentionItems.length} item{attentionItems.length !== 1 ? 's' : ''}</span>
              </div>
            </CardHeader>
            <CardContent>
              {attentionItems.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center">All clear</p>
              ) : (
                <div className="space-y-0">
                  {attentionItems.map((item, i) => (
                    <div key={i} className={`flex items-center gap-3 py-3 ${i > 0 ? 'border-t' : ''}`}>
                      <div className="shrink-0">{attentionIconMap[item.icon] ?? <AlertCircle className="h-4 w-4" />}</div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium">{item.title}</p>
                        <p className="text-xs text-muted-foreground truncate">{item.subtitle}</p>
                      </div>
                      <Link href={item.href}>
                        <Button variant="outline" size="sm" className="text-xs h-7 px-3">
                          {item.action}
                        </Button>
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Monthly Results (admin only) */}
          {isAdmin && monthlyStats && (
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">{monthName} results</CardTitle>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Revenue progress */}
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-muted-foreground">Gross freight vs goal</span>
                    <span className="font-medium">
                      <span className={monthlyStats.grossRevenue >= monthlyStats.revenueGoal ? 'text-green-600' : 'text-[#C41E3A]'}>
                        {moneyShort(monthlyStats.grossRevenue)}
                      </span>
                      {' / '}{moneyShort(monthlyStats.revenueGoal)}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-muted overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        monthlyStats.grossRevenue >= monthlyStats.revenueGoal ? 'bg-green-500' : 'bg-[#C41E3A]'
                      }`}
                      style={{ width: `${Math.min(100, (monthlyStats.grossRevenue / monthlyStats.revenueGoal) * 100)}%` }}
                    />
                  </div>
                </div>

                {/* Metrics grid */}
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-muted-foreground">Loads delivered</p>
                    <p className="text-xl font-bold">{monthlyStats.loadsDelivered}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">On-time delivery</p>
                    <p className="text-xl font-bold">{monthlyStats.onTimePercent}%</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Avg rate / mile</p>
                    <p className="text-xl font-bold">{money(monthlyStats.avgRatePerMile)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Dispatch fees earned</p>
                    <p className="text-xl font-bold">{money(monthlyStats.dispatchFees)}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Recent Wins */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Recent wins</CardTitle>
                <span className="text-xs text-muted-foreground">Last 7 days</span>
              </div>
            </CardHeader>
            <CardContent>
              {recentWins.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center">No recent completions</p>
              ) : (
                <div className="space-y-0">
                  {recentWins.slice(0, 5).map((win, i) => (
                    <div key={i} className={`flex items-start gap-3 py-2.5 ${i > 0 ? 'border-t' : ''}`}>
                      <CheckCircle2 className="h-4 w-4 text-green-500 mt-0.5 shrink-0" />
                      <div className="min-w-0">
                        <p className="text-sm font-medium">{win.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {win.subtitle} &middot; {new Date(win.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function StatCard({
  title,
  value,
  icon,
  subtitle,
  variant = 'default',
}: {
  title: string;
  value: number;
  icon: React.ReactNode;
  subtitle?: string;
  variant?: 'default' | 'warning' | 'danger';
}) {
  const borderColor = {
    default: '',
    warning: 'border-l-4 border-l-yellow-400',
    danger: 'border-l-4 border-l-[#C41E3A]',
  }[variant];

  return (
    <Card className={borderColor}>
      <CardContent className="pt-4 pb-3">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-xs text-muted-foreground">{title}</p>
            <p className="text-3xl font-bold mt-0.5">{value}</p>
            {subtitle && <p className="text-[11px] text-muted-foreground mt-0.5">{subtitle}</p>}
          </div>
          <div className="text-muted-foreground/40">{icon}</div>
        </div>
      </CardContent>
    </Card>
  );
}