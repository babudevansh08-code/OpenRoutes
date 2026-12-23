import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../services/api';

export function useRouteOpt() {
  const [depots, setDepots] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [routeResult, setRouteResult] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [optimizing, setOptimizing] = useState(false);
  const [optimizingStage, setOptimizingStage] = useState('');
  const [toast, setToast] = useState(null);
  const optimizingRef = useRef(false);

  const notify = useCallback((type, message) => {
    setToast({ type, message, id: Date.now() });
  }, []);

  const clearToast = useCallback(() => setToast(null), []);

  const refreshAll = useCallback(async () => {
    try {
      const [d, c, v, r, a] = await Promise.all([
        api.getDepots(),
        api.getCustomers(),
        api.getVehicles(),
        api.getRoutes(),
        api.getAnalytics(),
      ]);
      setDepots(d);
      setCustomers(c);
      setVehicles(v);
      setRouteResult(r);
      setAnalytics(a);
    } catch (err) {
      notify('error', `Failed to connect to backend API: ${err.message}`);
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    refreshAll();
  }, [refreshAll]);

  const loadDemoData = useCallback(async () => {
    try {
      const res = await api.loadDemoData();
      await refreshAll();
      notify('success', res.message || 'Sample logistics dataset loaded.');
    } catch (err) {
      notify('error', err.message);
    }
  }, [refreshAll, notify]);

  const runOptimization = useCallback(
    async ({
      time_limit_seconds = 5,
      use_osrm = true,
      service_time_minutes = 10,
      label = 'Optimization Run',
    } = {}) => {
      // Prevent duplicate concurrent optimization requests
      if (optimizingRef.current) {
        return null;
      }
      optimizingRef.current = true;
      setOptimizing(true);
      setOptimizingStage('Preparing data');

      const t1 = setTimeout(() => setOptimizingStage('Calculating distances'), 350);
      const t2 = setTimeout(() => setOptimizingStage('Optimizing routes'), 1400);

      try {
        const res = await api.optimize({
          time_limit_seconds,
          use_osrm,
          service_time_minutes,
          label,
        });
        setOptimizingStage('Preparing results');
        setRouteResult(res);
        const a = await api.getAnalytics();
        setAnalytics(a);
        if (res.feasible) {
          notify('success', res.message);
        } else {
          notify('warning', res.message || 'No feasible route plan found.');
        }
        return res;
      } catch (err) {
        notify('error', err.message || 'Optimization request failed.');
        return null;
      } finally {
        clearTimeout(t1);
        clearTimeout(t2);
        optimizingRef.current = false;
        setOptimizing(false);
        setOptimizingStage('');
      }
    },
    [notify]
  );

  const exportCsv = useCallback(
    async (type = 'routes') => {
      try {
        await api.exportCsv(type);
        notify('success', `Exported ${type} CSV successfully.`);
      } catch (err) {
        notify('error', err.message);
      }
    },
    [notify]
  );

  return {
    depots,
    customers,
    vehicles,
    routeResult,
    analytics,
    loading,
    optimizing,
    optimizingStage,
    toast,
    notify,
    clearToast,
    refreshAll,
    loadDemoData,
    runOptimization,
    exportCsv,
  };
}
