/**
 * ============================================================================
 * FILE: FrontEnd/src/features/bonus/GroupOrderPage.jsx
 * ============================================================================
 * WHAT THIS FILE CONTAINS:
 *   Group Orders UI supporting both:
 *     - Host mode (inside Dashboard Sidebar -> "Group Orders")
 *     - Shared-link friend mode (public route `/group/:code`)
 *
 * WHAT THIS FILE IS USED FOR:
 *   Lets a host create a shareable link for a restaurant so friends can add
 *   their own dishes under their names, then sync all safe items straight
 *   into the host's MongoDB cart for guarded checkout.
 *
 * WHAT THIS FILE DOES:
 *   - Host creates a group order from any open restaurant in their city.
 *   - Displays a 1-click Copy Link button (`/group/<CODE>`).
 *   - Friends add/remove items by name & dish without needing to sign up.
 *   - Host clicks "Sync to My Cart" (runs backend safety guardrails).
 * ============================================================================
 */

import { useCallback, useEffect, useState } from "react";
import {
  Check,
  Copy,
  Link2,
  Loader2,
  Plus,
  ShoppingCart,
  Trash2,
  Users,
} from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { useApp } from "../../context/AppContext.jsx";
import {
  addGroupOrderItemApi,
  createGroupOrderApi,
  fetchGroupOrderApi,
  fetchGroupOrdersApi,
  fetchRestaurants,
  removeGroupOrderItemApi,
  syncGroupOrderToCartApi,
} from "../../services/api.js";

function GroupRoomView({ code, isPublic = false, onSynced }) {
  const [group, setGroup] = useState(null);
  const [menu, setMenu] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [memberName, setMemberName] = useState("");
  const [addingDishId, setAddingDishId] = useState(null);
  const [copied, setCopied] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncNote, setSyncNote] = useState("");

  const loadRoom = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchGroupOrderApi(code);
      setGroup(data.group);
      setMenu(data.menu ?? []);
    } catch (err) {
      setError(err.message || "Group order not found.");
    } finally {
      setLoading(false);
    }
  }, [code]);

  useEffect(() => {
    loadRoom();
  }, [loadRoom]);

  const shareUrl = `${window.location.origin}/group/${code}`;

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleAddItem = async (dishId) => {
    if (!memberName.trim()) {
      setError("Enter your name before adding a dish.");
      return;
    }
    setError("");
    setAddingDishId(dishId);
    try {
      const data = await addGroupOrderItemApi(code, {
        memberName: memberName.trim(),
        dishId,
        quantity: 1,
      });
      setGroup(data.group);
    } catch (err) {
      setError(err.message || "Could not add item.");
    } finally {
      setAddingDishId(null);
    }
  };

  const handleRemoveItem = async (itemId) => {
    try {
      const data = await removeGroupOrderItemApi(code, itemId);
      setGroup(data.group);
    } catch (err) {
      setError(err.message || "Could not remove item.");
    }
  };

  const handleSyncToCart = async () => {
    setSyncing(true);
    setError("");
    setSyncNote("");
    try {
      const data = await syncGroupOrderToCartApi(code);
      setGroup(data.group);
      const skippedMsg =
        data.skipped?.length > 0
          ? ` Skipped ${data.skipped.length} item(s) blocked by your diet/allergen guardrails.`
          : "";
      setSyncNote(`Synced ${data.addedCount} item(s) to your cart!${skippedMsg}`);
      onSynced?.(data.items);
    } catch (err) {
      setError(err.message || "Could not sync to cart.");
    } finally {
      setSyncing(false);
    }
  };

  if (loading) {
    return (
      <div className="twiggy-card flex items-center justify-center gap-2 p-10 text-[#746254]">
        <Loader2 className="h-5 w-5 animate-spin text-[#DE6218]" />
        Loading group order...
      </div>
    );
  }

  if (!group) {
    return (
      <div className="twiggy-card p-8 text-center">
        <p className="font-bold text-[#221912]">{error || "Group order not found."}</p>
        {isPublic && (
          <Link to="/" className="mt-3 inline-block text-sm font-semibold text-[#DE6218] hover:underline">
            Go to Twiggy →
          </Link>
        )}
      </div>
    );
  }

  const total = (group.items ?? []).reduce((sum, i) => sum + i.price * i.quantity, 0);

  return (
    <div className="space-y-5">
      <section className="twiggy-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[#F5E2CE] px-2.5 py-0.5 font-mono text-[11.5px] font-bold text-[#A8400B]">
                {group.code}
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  group.status === "OPEN"
                    ? "bg-[#E1EFE4] text-[#1F7A44]"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                {group.status}
              </span>
            </div>
            <h2 className="mt-1.5 text-[19px] font-extrabold text-[#221912]">{group.title}</h2>
            <p className="text-[13px] text-[#746254]">
              Hosted by <strong>{group.hostName}</strong> · {group.restaurantName} ({group.city})
            </p>
          </div>

          <button
            type="button"
            onClick={copyLink}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2AE82] bg-[#FFF8F1] px-3.5 py-2 text-[13px] font-semibold text-[#A8400B] hover:bg-[#F4DFC9]"
          >
            {copied ? <Check className="h-4 w-4 text-[#1F7A44]" /> : <Copy className="h-4 w-4" />}
            {copied ? "Link Copied!" : "Copy Share Link"}
          </button>
        </div>

        <p className="mt-3 flex items-center gap-2 rounded-xl bg-[#EFE7DA] px-3 py-2 font-mono text-[12px] text-[#59483C] break-all">
          <Link2 className="h-3.5 w-3.5 shrink-0 text-[#DE6218]" />
          {shareUrl}
        </p>

        {error && (
          <div className="mt-3 rounded-xl border border-[#E2B8B4] bg-[#F5DFDD] px-3.5 py-2.5 text-[13px] text-rose-700">
            {error}
          </div>
        )}
        {syncNote && (
          <div className="mt-3 rounded-xl border border-[#B8D6BE] bg-[#E1EFE4] px-3.5 py-2.5 text-[13px] text-[#1F7A44]">
            {syncNote}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        {/* Menu to Add From */}
        <section className="twiggy-card p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#DDD2C2] pb-3.5">
            <h3 className="text-[15.5px] font-bold text-[#221912]">
              Add from {group.restaurantName}
            </h3>
            <input
              type="text"
              value={memberName}
              onChange={(e) => setMemberName(e.target.value)}
              placeholder="Your name (e.g. Aarav)"
              className="h-9 w-48 rounded-lg border border-[#C8B9A3] px-3 text-[13px] focus:border-[#DE6218] focus:outline-none"
            />
          </div>

          <ul className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {menu.slice(0, 14).map((dish) => (
              <li
                key={dish.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-[#DDD2C2] bg-[#F4EDE2] p-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-bold text-[#221912]">{dish.name}</p>
                  <p className="text-[11.5px] text-[#746254]">
                    ₹{dish.price} · {dish.jain_friendly ? "Jain" : dish.veg_type}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={group.status !== "OPEN" || addingDishId === dish.id}
                  onClick={() => handleAddItem(dish.id)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#DE6218] bg-[#F8F3EB] px-2.5 py-1 text-[12px] font-semibold text-[#DE6218] hover:bg-[#DE6218] hover:text-white disabled:opacity-50"
                >
                  <Plus className="h-3 w-3" />
                  Add
                </button>
              </li>
            ))}
          </ul>
        </section>

        {/* Shared Group Cart */}
        <section className="twiggy-card flex h-fit flex-col p-5">
          <div className="flex items-center justify-between border-b border-[#DDD2C2] pb-3.5">
            <h3 className="flex items-center gap-2 text-[15.5px] font-bold text-[#221912]">
              <Users className="h-4 w-4 text-[#DE6218]" />
              Shared Bill ({group.items?.length ?? 0} items)
            </h3>
            <span className="text-[15px] font-extrabold text-[#221912]">₹{total}</span>
          </div>

          {group.items?.length === 0 ? (
            <p className="py-8 text-center text-[13px] text-[#746254]">
              Share the link so friends can add their dishes!
            </p>
          ) : (
            <ul className="my-3 space-y-2">
              {group.items.map((item) => (
                <li
                  key={item._id}
                  className="flex items-center justify-between gap-2 rounded-xl bg-[#EFE7DA] px-3 py-2 text-[13px]"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#221912]">{item.name}</p>
                    <p className="text-[11.5px] text-[#746254]">
                      Added by <strong>{item.memberName}</strong>
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">₹{item.price * item.quantity}</span>
                    {group.status === "OPEN" && (
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(item._id)}
                        aria-label={`Remove ${item.name}`}
                        className="text-[#8F7E70] hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}

          {!isPublic && (
            <button
              type="button"
              disabled={syncing || !group.items?.length}
              onClick={handleSyncToCart}
              className="mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#DE6218] text-[13.5px] font-semibold text-white hover:bg-[#C95212] disabled:opacity-50"
            >
              <ShoppingCart className="h-4 w-4" />
              {syncing ? "Syncing..." : "Sync to My Cart & Checkout"}
            </button>
          )}
        </section>
      </div>
    </div>
  );
}

// Public route component for friends opening `/group/:code`
export function PublicGroupOrderPage() {
  const { code } = useParams();
  return (
    <div className="min-h-screen bg-[#EFE7DA] px-4 py-8">
      <div className="mx-auto max-w-[1120px]">
        <div className="mb-5 flex items-center justify-between">
          <h1 className="text-[20px] font-extrabold text-[#221912]">
            Twiggy <span className="text-[#DE6218]">Group Order</span>
          </h1>
          <Link to="/login" className="text-[13px] font-semibold text-[#DE6218] hover:underline">
            Sign in →
          </Link>
        </div>
        <GroupRoomView code={code} isPublic />
      </div>
    </div>
  );
}

// Host manager tab inside the authenticated Dashboard
export default function GroupOrderPage() {
  const { selectedCity, setCartItems, setActiveTab, showToast } = useApp();
  const [groups, setGroups] = useState([]);
  const [restaurants, setRestaurants] = useState([]);
  const [selectedRestId, setSelectedRestId] = useState("");
  const [title, setTitle] = useState("Team Lunch");
  const [creating, setCreating] = useState(false);
  const [activeCode, setActiveCode] = useState("");

  useEffect(() => {
    fetchGroupOrdersApi()
      .then((d) => setGroups(d.groups ?? []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchRestaurants({ city: selectedCity, is_open: true, limit: 30 })
      .then((d) => {
        const list = d.restaurants ?? [];
        setRestaurants(list);
        if (list[0]) setSelectedRestId(list[0].id);
      })
      .catch(() => {});
  }, [selectedCity]);

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!selectedRestId) return;
    setCreating(true);
    try {
      const data = await createGroupOrderApi({ restaurantId: selectedRestId, title });
      setGroups((prev) => [data.group, ...prev]);
      setActiveCode(data.group.code);
      showToast(`Group link created: ${data.group.code}`);
    } catch (err) {
      showToast(err.message || "Could not create group order", "error");
    } finally {
      setCreating(false);
    }
  };

  if (activeCode) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => setActiveCode("")}
          className="text-[13px] font-semibold text-[#746254] hover:text-[#221912]"
        >
          ← Back to all group orders
        </button>
        <GroupRoomView
          code={activeCode}
          onSynced={(items) => {
            if (Array.isArray(items)) setCartItems(items);
            showToast("Group items synced to your cart!");
            setActiveTab("cart");
          }}
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <section className="twiggy-card p-5">
        <h2 className="flex items-center gap-2 text-[17px] font-bold text-[#221912]">
          <Users className="h-5 w-5 text-[#DE6218]" />
          Start a Group Order
        </h2>
        <p className="mt-1 text-[13.5px] text-[#746254]">
          Create a shared link so friends can add their dishes without signing up, then check out
          together safely.
        </p>

        <form onSubmit={handleCreate} className="mt-4 flex flex-wrap gap-3">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Group order name"
            className="h-11 w-52 rounded-xl border border-[#DDD2C2] bg-[#F4EDE2] px-3.5 text-[14px] focus:border-[#DE6218] focus:outline-none"
          />
          <select
            value={selectedRestId}
            onChange={(e) => setSelectedRestId(e.target.value)}
            className="h-11 min-w-[220px] flex-1 rounded-xl border border-[#DDD2C2] bg-[#F8F3EB] px-3.5 text-[14px] focus:border-[#DE6218] focus:outline-none"
          >
            {restaurants.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name} ({r.cuisine} · ★ {r.rating})
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={creating || !selectedRestId}
            className="h-11 rounded-xl bg-[#DE6218] px-5 text-[14px] font-semibold text-white hover:bg-[#C95212] disabled:opacity-50"
          >
            {creating ? "Creating..." : "Create Share Link"}
          </button>
        </form>
      </section>

      {groups.length > 0 && (
        <section className="twiggy-card p-5">
          <h3 className="text-[15.5px] font-bold text-[#221912]">Your Group Orders</h3>
          <ul className="mt-3 divide-y divide-[#F1F1F1]">
            {groups.map((g) => (
              <li key={g.code} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div>
                  <p className="text-[14px] font-bold text-[#221912]">
                    {g.title}{" "}
                    <span className="ml-1.5 rounded bg-[#F5E2CE] px-2 py-0.5 font-mono text-[11px] text-[#A8400B]">
                      {g.code}
                    </span>
                  </p>
                  <p className="text-[12.5px] text-[#746254]">
                    {g.restaurantName} · {g.items?.length ?? 0} item(s) · {g.status}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveCode(g.code)}
                  className="rounded-lg border border-[#E2AE82] px-3.5 py-1.5 text-[12.5px] font-semibold text-[#A8400B] hover:bg-[#F5E2CE]"
                >
                  Open Room
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
