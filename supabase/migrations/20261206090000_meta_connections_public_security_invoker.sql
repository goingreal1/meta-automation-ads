-- The view ran with its owner's rights, so every company could read every company's Facebook connections. It now follows the table's company-only rule.
alter view public.meta_connections_public set (security_invoker = true);
