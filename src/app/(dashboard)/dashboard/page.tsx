import { redirect } from 'next/navigation';
import { getAuthUser } from '@/lib/supabase/get-auth-user';
import { createAdminClient } from '@/lib/supabase/admin';
import { AdminDashboard } from '@/components/dashboard/admin-dashboard';

export default async function DashboardPage() {
  const user = await getAuthUser();
  if (!user) redirect('/login');

  const admin = createAdminClient();
  const isAdmin = user.role === 'admin';
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const sevenDaysAgo = new Date(now.getTime() - 7 * 86400000).toISOString();

  const [
    { count: activeClients },
    { count: inactiveClients },
    { data: todayLoads },
    { data: inTransitLoads },
    { data: allDrivers },
    { data: recentCompleted },
  ] = await Promise.all([
    admin.from('clients').select('*', { count: 'exact', head: true }).eq('status', 'active'),
    admin.from('clients').select('*', { count: 'exact', head: true }).eq('status', 'inactive'),
    // Loads with pickup or delivery today
    admin
      .from('loads')
      .select('*, drivers(full_name), vehicles(unit_number), clients(company_legal_name)')
      .or(`pickup_date.eq.${today},delivery_date.eq.${today}`)
      .not('status', 'eq', 'cancelled')
      .order('pickup_date', { ascending: true }),
    // Loads currently in transit
    admin
      .from('loads')
      .select('*, drivers(full_name, id), vehicles(unit_number), clients(company_legal_name)')
      .in('status', ['in_transit', 'en_route_pickup', 'at_pickup', 'loaded', 'at_delivery'])
      .order('delivery_date', { ascending: true }),
    // All active drivers with their current load
    admin
      .from('drivers')
      .select('id, full_name, status, client_id, clients(company_legal_name)')
      .eq('status', 'active')
      .order('full_name'),
    // Recently completed/delivered loads (last 7 days)
    admin
      .from('loads')
      .select('*, drivers(full_name), clients(company_legal_name)')
      .in('status', ['completed', 'delivered'])
      .gte('updated_at', sevenDaysAgo)
      .order('updated_at', { ascending: false })
      .limit(10),
  ]);

  // Loads missing rate cons or BOLs (needs attention)
  const { data: attentionLoads } = await admin
    .from('loads')
    .select('id, load_number, status, rate_con_received, bol_submitted, rate, driver_id, delivery_date, actual_delivery_time, clients(company_legal_name), drivers(full_name)')
    .not('status', 'in', '(completed,cancelled)')
    .order('pickup_date', { ascending: true })
    .limit(100);

  // Build attention items
  const attentionItems: { icon: string; title: string; subtitle: string; action: string; href: string }[] = [];

  const unsignedRateCons = (attentionLoads ?? []).filter((l) => !l.rate_con_received && l.status !== 'created');
  if (unsignedRateCons.length > 0) {
    attentionItems.push({
      icon: 'file',
      title: `${unsignedRateCons.length} rate con${unsignedRateCons.length > 1 ? 's' : ''} unsigned`,
      subtitle: unsignedRateCons.slice(0, 2).map((l) => l.load_number).join(', '),
      action: 'Review',
      href: '/dispatch/loads',
    });
  }

  // Drivers needing a load (active drivers without an in-progress load)
  const activeLoadDriverIds = new Set(
    (inTransitLoads ?? []).map((l) => l.driver_id).filter(Boolean)
  );
  const driversNeedingLoad = (allDrivers ?? []).filter((d) => !activeLoadDriverIds.has(d.id));
  if (driversNeedingLoad.length > 0) {
    attentionItems.push({
      icon: 'users',
      title: `${driversNeedingLoad.length} driver${driversNeedingLoad.length > 1 ? 's' : ''} need a next load`,
      subtitle: driversNeedingLoad.slice(0, 2).map((d) => d.full_name).join(', '),
      action: 'Price',
      href: '/calculator',
    });
  }

  // Delivered loads missing POD
  const missingPod = (attentionLoads ?? []).filter(
    (l) => (l.status === 'delivered') && !l.bol_submitted
  );
  if (missingPod.length > 0) {
    attentionItems.push({
      icon: 'upload',
      title: `POD missing · ${missingPod[0].load_number}`,
      subtitle: `Delivered ${missingPod[0].delivery_date ?? ''} · blocks invoicing`,
      action: 'Upload',
      href: `/dispatch/loads/${missingPod[0].id}`,
    });
  }

  // Loads without a rate (needs pricing)
  if (isAdmin) {
    const unpriced = (attentionLoads ?? []).filter((l) => !l.rate && l.status !== 'created');
    if (unpriced.length > 0) {
      attentionItems.push({
        icon: 'dollar',
        title: `${unpriced.length} load${unpriced.length > 1 ? 's' : ''} need pricing`,
        subtitle: unpriced.slice(0, 2).map((l) => l.load_number).join(', '),
        action: 'Price',
        href: '/calculator',
      });
    }
  }

  // Build today's schedule from loads
  const scheduleStops = buildScheduleStops(todayLoads ?? [], today);

  // Build driver board
  const driverBoard = buildDriverBoard(allDrivers ?? [], inTransitLoads ?? [], todayLoads ?? []);

  // Monthly stats (admin only)
  let monthlyStats = null;
  if (isAdmin) {
    const monthStart = new Date();
    monthStart.setDate(1);
    const monthStartStr = monthStart.toISOString().slice(0, 10);

    const { data: monthLoads } = await admin
      .from('loads')
      .select('rate, miles, dispatch_fee_amount, status, delivery_date, actual_delivery_time')
      .in('status', ['completed', 'delivered'])
      .gte('delivery_date', monthStartStr);

    const delivered = monthLoads ?? [];
    const totalRevenue = delivered.reduce((s, l) => s + (Number(l.rate) || 0), 0);
    const totalMiles = delivered.reduce((s, l) => s + (Number(l.miles) || 0), 0);
    const totalFees = delivered.reduce((s, l) => s + (Number(l.dispatch_fee_amount) || 0), 0);
    const onTime = delivered.filter((l) => {
      if (!l.delivery_date || !l.actual_delivery_time) return true;
      return new Date(l.actual_delivery_time) <= new Date(l.delivery_date + 'T23:59:59');
    }).length;

    monthlyStats = {
      loadsDelivered: delivered.length,
      grossRevenue: totalRevenue,
      avgRatePerMile: totalMiles > 0 ? totalRevenue / totalMiles : 0,
      dispatchFees: totalFees,
      onTimePercent: delivered.length > 0 ? Math.round((onTime / delivered.length) * 100) : 0,
      revenueGoal: 48000,
    };
  }

  // Recent wins (last 7 days)
  const recentWins: { title: string; subtitle: string; date: string }[] = [];
  for (const load of recentCompleted ?? []) {
    if (load.status === 'delivered' || load.status === 'completed') {
      recentWins.push({
        title: `${load.load_number} delivered${load.actual_delivery_time && load.delivery_date && new Date(load.actual_delivery_time) <= new Date(load.delivery_date + 'T23:59:59') ? ' early' : ''}`,
        subtitle: `${load.destination_city}, ${load.destination_state}`,
        date: load.updated_at,
      });
    }
  }

  // Build pickups/deliveries today counts
  const pickupsToday = (todayLoads ?? []).filter((l) => l.pickup_date === today);
  const deliveriesToday = (todayLoads ?? []).filter((l) => l.delivery_date === today);
  const pickupsComplete = pickupsToday.filter((l) =>
    ['loaded', 'in_transit', 'at_delivery', 'delivered', 'completed'].includes(l.status)
  ).length;
  const deliveriesComplete = deliveriesToday.filter((l) =>
    ['delivered', 'completed'].includes(l.status)
  ).length;

  return (
    <AdminDashboard
      userName={user.fullName?.split(' ')[0] || 'there'}
      userRole={user.role}
      stats={{
        activeClients: activeClients ?? 0,
        inactiveClients: inactiveClients ?? 0,
        loadsInTransit: (inTransitLoads ?? []).length,
        pickupsToday: pickupsToday.length,
        pickupsComplete,
        deliveriesToday: deliveriesToday.length,
        deliveriesComplete,
        driversNeedingLoad: driversNeedingLoad.length,
        needsAttention: attentionItems.length,
      }}
      scheduleStops={scheduleStops}
      driverBoard={driverBoard}
      attentionItems={attentionItems}
      monthlyStats={monthlyStats}
      recentWins={recentWins}
    />
  );
}

// ── Helpers ──

interface ScheduleStop {
  time: string;
  type: 'pickup' | 'delivery';
  loadNumber: string;
  location: string;
  driver: string;
  status: string;
  loadId: string;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function buildScheduleStops(loads: any[], today: string): ScheduleStop[] {
  const stops: ScheduleStop[] = [];

  for (const load of loads) {
    if (load.pickup_date === today) {
      stops.push({
        time: load.pickup_window_start || '',
        type: 'pickup',
        loadNumber: load.load_number,
        location: `${load.origin_city}, ${load.origin_state}`,
        driver: load.drivers?.full_name ?? '—',
        status: load.status,
        loadId: load.id,
      });
    }
    if (load.delivery_date === today) {
      stops.push({
        time: load.delivery_window_start || '',
        type: 'delivery',
        loadNumber: load.load_number,
        location: `${load.destination_city}, ${load.destination_state}`,
        driver: load.drivers?.full_name ?? '—',
        status: load.status,
        loadId: load.id,
      });
    }
  }

  stops.sort((a, b) => a.time.localeCompare(b.time));
  return stops;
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

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function buildDriverBoard(drivers: any[], inTransitLoads: any[], todayLoads: any[]): DriverBoardRow[] {
  return drivers.map((d) => {
    const currentLoad = inTransitLoads.find((l) => l.driver_id === d.id);
    const hasToday = todayLoads.some((l) => l.driver_id === d.id);

    let status = 'Off duty';
    if (currentLoad) {
      const s = currentLoad.status;
      if (s === 'in_transit') status = 'In transit';
      else if (s === 'en_route_pickup') status = 'To pickup';
      else if (s === 'at_pickup') status = 'At pickup';
      else if (s === 'loaded') status = 'Loaded';
      else if (s === 'at_delivery') status = 'At delivery';
      else status = s.replace(/_/g, ' ');
    } else if (hasToday) {
      status = 'Scheduled';
    }

    return {
      id: d.id,
      name: d.full_name,
      company: d.clients?.company_legal_name ?? '',
      status,
      currentLoad: currentLoad?.load_number ?? null,
      currentLoadRoute: currentLoad
        ? `${currentLoad.origin_city} → ${currentLoad.destination_city}`
        : null,
      loadId: currentLoad?.id ?? null,
      emptyAt: currentLoad?.delivery_date ?? null,
      needsLoad: !currentLoad,
    };
  });
}