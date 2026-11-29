import { useEffect, useState } from 'react';
import { Plus, Shield, Trash2, UserPlus } from 'lucide-react';
import {
  addKitItem,
  createGiftItem,
  createRecipient,
  deleteGiftItem,
  removeKitItem,
  updateGiftItemStock,
  updateStaffRole,
} from '../lib/firestoreService';
import type {
  AuthUser,
  GiftDistribution,
  GiftItem,
  GiftKit,
  KitItem,
  Recipient,
  UserRole,
} from '../types/fest';

interface InventoryKitsViewProps {
  items: GiftItem[];
  kits: GiftKit[];
  kitItems: KitItem[];
  recipients: Recipient[];
  distributions: GiftDistribution[];
  staffUsers: AuthUser[];
  currentUser: AuthUser;
}

export function InventoryKitsView({
  items,
  kits,
  kitItems,
  recipients,
  distributions,
  staffUsers,
  currentUser,
}: InventoryKitsViewProps) {
  const [activeSubTab, setActiveSubTab] = useState<
    'inventory' | 'kits' | 'recipients' | 'staff'
  >('inventory');
  const [feedback, setFeedback] = useState<{
    type: 'ok' | 'err';
    msg: string;
  } | null>(null);

  // Add Item Form
  const [itemName, setItemName] = useState('');
  const [variant, setVariant] = useState('');
  const [totalQty, setTotalQty] = useState('50');

  // Restock Inline State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editQty, setEditQty] = useState('');

  // Add KitItem Form (supports dropdown + custom textfield combo)
  const [selectedKitId, setSelectedKitId] = useState<string>(kits[0]?.id ?? '');
  const [selectedGiftItemId, setSelectedGiftItemId] = useState<string>(
    items[0]?.id ?? '',
  );
  const [customGiftItemText, setCustomGiftItemText] = useState<string>(
    items[0]
      ? `${items[0].item_name}${items[0].variant ? ` (${items[0].variant})` : ''}`
      : '',
  );
  const [customGiftQtyStock, setCustomGiftQtyStock] = useState<string>('50');
  const [qtyPerKit, setQtyPerKit] = useState('1');

  useEffect(() => {
    if (!selectedKitId && kits[0]?.id) {
      setSelectedKitId(kits[0].id);
    }
  }, [kits, selectedKitId]);

  // Add Recipient Form
  const [recName, setRecName] = useState('');
  const [recRole, setRecRole] = useState<Recipient['role']>('PARTICIPANT');
  const [recSegment, setRecSegment] = useState('IUPC');
  const [recTeam, setRecTeam] = useState('');
  const [recSize, setRecSize] = useState<Recipient['tshirt_size']>('L');
  const [recPhone, setRecPhone] = useState('+88017');

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await createGiftItem({
        item_name: itemName,
        variant: variant.trim() || null,
        total_quantity: Number(totalQty),
      });
      setItemName('');
      setVariant('');
      setTotalQty('50');
      setFeedback({ type: 'ok', msg: 'Gift item added to Firestore inventory.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Failed to create item.',
      });
    }
  };

  const handleSaveStock = async (item: GiftItem) => {
    setFeedback(null);
    try {
      await updateGiftItemStock(
        item.id,
        Number(editQty),
        item.distributed_quantity,
      );
      setEditingId(null);
      setFeedback({ type: 'ok', msg: 'Stock quantity synced to Firestore.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Failed to update stock.',
      });
    }
  };

  const handleDeleteItem = async (id: string) => {
    setFeedback(null);
    try {
      await deleteGiftItem(id, distributions);
      setFeedback({ type: 'ok', msg: 'Gift item removed.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Unable to delete item.',
      });
    }
  };

  const handleAddKitItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!selectedKitId) {
      setFeedback({ type: 'err', msg: 'Select a target Gift Kit first.' });
      return;
    }
    try {
      let targetGiftItemId = selectedGiftItemId || null;
      const typed = customGiftItemText.trim();

      if (!targetGiftItemId) {
        if (!typed) {
          setFeedback({
            type: 'err',
            msg: 'Enter a gift item name or select an existing item from the dropdown.',
          });
          return;
        }
        const existingMatch = items.find((g) => {
          const label =
            `${g.item_name}${g.variant ? ` (${g.variant})` : ''}`.toLowerCase();
          return (
            label === typed.toLowerCase() ||
            g.item_name.toLowerCase() === typed.toLowerCase()
          );
        });

        if (existingMatch) {
          targetGiftItemId = existingMatch.id;
        } else {
          targetGiftItemId = await createGiftItem({
            item_name: typed,
            variant: null,
            total_quantity: Math.max(1, Number(customGiftQtyStock) || 50),
          });
        }
      }

      await addKitItem({
        kit_id: selectedKitId,
        gift_item_id: targetGiftItemId,
        quantity_per_kit: Number(qtyPerKit) || 1,
        existingKitItems: kitItems,
      });
      setFeedback({ type: 'ok', msg: 'Item attached to Gift Kit.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Failed to attach item.',
      });
    }
  };

  const handleRemoveKitItem = async (kitItemId: string) => {
    setFeedback(null);
    try {
      await removeKitItem(kitItemId);
      setFeedback({ type: 'ok', msg: 'Removed item from kit.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Failed to remove kit item.',
      });
    }
  };

  const handleCreateRecipient = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      const created = await createRecipient({
        full_name: recName,
        role: recRole,
        segment_name: recSegment.trim() || null,
        team_name: recTeam.trim() || null,
        tshirt_size: recSize,
        phone: recPhone,
      });
      setRecName('');
      setRecTeam('');
      setFeedback({
        type: 'ok',
        msg: `Registered ${recName.trim()} with QR Hash ${created.qr_code_hash}`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        msg:
          err instanceof Error ? err.message : 'Failed to register recipient.',
      });
    }
  };

  const handleRoleChange = async (targetUser: AuthUser, nextRole: UserRole) => {
    setFeedback(null);
    try {
      await updateStaffRole(targetUser.uid, nextRole);
      setFeedback({
        type: 'ok',
        msg: `Updated ${targetUser.full_name} to ${nextRole}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Failed to update role.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Inventory, Kits &amp; Recipients
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage Firestore stock levels, role-assigned GiftKits, QR-enabled recipients, and staff access roles.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 border border-slate-200 bg-slate-100 p-1">
          {(
            [
              ['inventory', 'Gift Inventory'],
              ['kits', 'Gift Kits'],
              ['recipients', 'Recipients'],
              ['staff', 'Staff Roles'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveSubTab(key)}
              className={`px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                activeSubTab === key
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <div
          className={`border px-4 py-3 text-sm ${
            feedback.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-red-200 bg-red-50 text-red-900'
          }`}
        >
          {feedback.msg}
        </div>
      )}

      {activeSubTab === 'inventory' && (
        <div className="space-y-6">
          <form
            onSubmit={handleAddItem}
            className="grid grid-cols-1 gap-3 border border-slate-200 bg-white p-5 sm:grid-cols-4 sm:items-end"
          >
            <div>
              <label className="block text-xs font-medium text-slate-600">
                Item Name
              </label>
              <input
                type="text"
                required
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder="e.g. Fest Tote Bag"
                className="mt-1 w-full border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600">
                Variant (Optional)
              </label>
              <input
                type="text"
                value={variant}
                onChange={(e) => setVariant(e.target.value)}
                placeholder="e.g. L, XL, or N/A"
                className="mt-1 w-full border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600">
                Total Quantity
              </label>
              <input
                type="number"
                min={0}
                required
                value={totalQty}
                onChange={(e) => setTotalQty(e.target.value)}
                className="mt-1 w-full border border-slate-300 px-3 py-2 font-mono text-sm focus:border-teal-700 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center justify-center gap-2 bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Gift Item
            </button>
          </form>

          <div className="overflow-x-auto border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="px-5 py-3">Item Name</th>
                  <th className="px-5 py-3">Variant</th>
                  <th className="px-5 py-3 text-right">Total Stock</th>
                  <th className="px-5 py-3 text-right">Distributed</th>
                  <th className="px-5 py-3 text-right">Remaining</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {items.map((item) => (
                  <tr key={item.id} className="h-12 hover:bg-slate-50/70">
                    <td className="px-5 py-2.5 font-medium text-slate-900">
                      {item.item_name}
                    </td>
                    <td className="px-5 py-2.5 font-mono text-xs text-slate-600">
                      {item.variant || 'N/A'}
                    </td>
                    <td className="px-5 py-2.5 text-right font-mono tabular-nums">
                      {editingId === item.id ? (
                        <input
                          type="number"
                          min={item.distributed_quantity}
                          value={editQty}
                          onChange={(e) => setEditQty(e.target.value)}
                          className="w-20 border border-teal-700 px-2 py-1 text-right font-mono text-xs"
                        />
                      ) : (
                        item.total_quantity
                      )}
                    </td>
                    <td className="px-5 py-2.5 text-right font-mono text-slate-600 tabular-nums">
                      {item.distributed_quantity}
                    </td>
                    <td
                      className={`px-5 py-2.5 text-right font-mono font-semibold tabular-nums ${
                        item.remaining_quantity === 0
                          ? 'text-red-700'
                          : item.low_stock_alert
                            ? 'text-amber-700'
                            : 'text-emerald-700'
                      }`}
                    >
                      {item.remaining_quantity}
                      {item.low_stock_alert ? ' (Low)' : ''}
                    </td>
                    <td className="px-5 py-2.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        {editingId === item.id ? (
                          <>
                            <button
                              type="button"
                              onClick={() => handleSaveStock(item)}
                              className="bg-teal-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-teal-800"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="border border-slate-300 px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-100"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(item.id);
                                setEditQty(String(item.total_quantity));
                              }}
                              className="border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                            >
                              Restock
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteItem(item.id)}
                              title="Delete unused item"
                              className="p-1 text-slate-400 hover:text-red-700"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeSubTab === 'kits' && (
        <div className="space-y-6">
          <form
            onSubmit={handleAddKitItem}
            className="grid grid-cols-1 gap-3 border border-slate-200 bg-white p-5 sm:grid-cols-12 sm:items-end"
          >
            <div className="sm:col-span-3">
              <label className="block text-xs font-medium text-slate-600">
                Target Gift Kit
              </label>
              <select
                value={selectedKitId}
                onChange={(e) => setSelectedKitId(e.target.value)}
                className="mt-1 w-full border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
              >
                {kits.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.kit_name} ({k.target_role})
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-5">
              <label className="block text-xs font-medium text-slate-600">
                Gift Item (Type any new item or pick from dropdown)
              </label>
              <div className="mt-1 flex gap-1.5">
                <input
                  type="text"
                  value={customGiftItemText}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCustomGiftItemText(val);
                    const match = items.find((g) => {
                      const label = `${g.item_name}${g.variant ? ` (${g.variant})` : ''}`;
                      return label.toLowerCase() === val.trim().toLowerCase();
                    });
                    setSelectedGiftItemId(match ? match.id : '');
                  }}
                  placeholder="Type any gift item name..."
                  className="min-w-0 flex-1 border border-slate-300 bg-white px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                />
                <select
                  aria-label="Choose existing gift item"
                  value={selectedGiftItemId}
                  onChange={(e) => {
                    const idStr = e.target.value;
                    setSelectedGiftItemId(idStr);
                    const found = items.find((g) => g.id === idStr);
                    if (found) {
                      setCustomGiftItemText(
                        `${found.item_name}${found.variant ? ` (${found.variant})` : ''}`,
                      );
                    }
                  }}
                  className="w-40 shrink-0 border border-slate-300 bg-slate-50 px-2.5 py-2 text-xs text-slate-700 focus:border-teal-700 focus:outline-none"
                >
                  <option value="">+ New Item</option>
                  {items.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.item_name} {g.variant ? `(${g.variant})` : ''}
                    </option>
                  ))}
                </select>
              </div>
              {!selectedGiftItemId && customGiftItemText.trim() !== '' && (
                <div className="mt-1.5 flex items-center gap-2 text-xs text-teal-800">
                  <span>New item initial stock:</span>
                  <input
                    type="number"
                    min={1}
                    value={customGiftQtyStock}
                    onChange={(e) => setCustomGiftQtyStock(e.target.value)}
                    className="w-20 border border-teal-300 bg-teal-50 px-2 py-0.5 font-mono text-xs text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                </div>
              )}
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-600">
                Qty / Kit
              </label>
              <input
                type="number"
                min={1}
                value={qtyPerKit}
                onChange={(e) => setQtyPerKit(e.target.value)}
                className="mt-1 w-full border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>
            <button
              type="submit"
              className="sm:col-span-2 inline-flex items-center justify-center gap-2 bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              Attach to Kit
            </button>
          </form>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
            {kits.map((kit) => (
              <div key={kit.id} className="border border-slate-200 bg-white p-5">
                <p className="text-xs font-medium text-teal-700">
                  Target Role · {kit.target_role}
                </p>
                <h3 className="mt-1 text-base font-semibold text-slate-900">
                  {kit.kit_name}
                </h3>
                <ul className="mt-4 divide-y divide-slate-100 border-t border-slate-100">
                  {kit.items.map((ki) => (
                    <li
                      key={ki.id}
                      className="flex items-center justify-between py-2.5 text-sm"
                    >
                      <span className="text-slate-800">
                        {ki.quantity_per_kit}x{' '}
                        {ki.gift_item_detail?.item_name ??
                          `Item ${ki.gift_item_id}`}
                        {ki.gift_item_detail?.variant
                          ? ` (${ki.gift_item_detail.variant})`
                          : ''}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveKitItem(ki.id)}
                        className="text-xs text-slate-400 hover:text-red-700"
                      >
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeSubTab === 'recipients' && (
        <div className="space-y-6">
          <form
            onSubmit={handleCreateRecipient}
            className="grid grid-cols-1 gap-3 border border-slate-200 bg-white p-5 sm:grid-cols-3 lg:grid-cols-6 lg:items-end"
          >
            <div className="lg:col-span-2">
              <label className="block text-xs font-medium text-slate-600">
                Full Name
              </label>
              <input
                type="text"
                required
                value={recName}
                onChange={(e) => setRecName(e.target.value)}
                placeholder="e.g. Ashraful Islam"
                className="mt-1 w-full border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600">
                Role
              </label>
              <select
                value={recRole}
                onChange={(e) => setRecRole(e.target.value as Recipient['role'])}
                className="mt-1 w-full border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="PARTICIPANT">PARTICIPANT</option>
                <option value="JUDGE">JUDGE</option>
                <option value="GUEST">GUEST</option>
                <option value="VOLUNTEER">VOLUNTEER</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600">
                T-Shirt Size
              </label>
              <select
                value={recSize}
                onChange={(e) =>
                  setRecSize(e.target.value as Recipient['tshirt_size'])
                }
                className="mt-1 w-full border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="S">S</option>
                <option value="M">M</option>
                <option value="L">L</option>
                <option value="XL">XL</option>
                <option value="XXL">XXL</option>
                <option value="NONE">NONE</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600">
                Segment / Dept
              </label>
              <input
                type="text"
                value={recSegment}
                onChange={(e) => setRecSegment(e.target.value)}
                placeholder="IUPC / Hackathon"
                className="mt-1 w-full border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600">
                Phone
              </label>
              <input
                type="text"
                required
                value={recPhone}
                onChange={(e) => setRecPhone(e.target.value)}
                className="mt-1 w-full border border-slate-300 px-3 py-2 font-mono text-sm"
              />
            </div>
            <div className="sm:col-span-3 lg:col-span-6 flex items-center justify-between pt-2">
              <input
                type="text"
                value={recTeam}
                onChange={(e) => setRecTeam(e.target.value)}
                placeholder="Team Name (Optional)"
                className="w-64 border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-2 bg-teal-700 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap"
              >
                <UserPlus className="h-3.5 w-3.5" />
                Register Recipient &amp; Issue QR Hash
              </button>
            </div>
          </form>

          <div className="overflow-x-auto border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="px-5 py-3">QR Hash</th>
                  <th className="px-5 py-3">Name</th>
                  <th className="px-5 py-3">Role · Segment</th>
                  <th className="px-5 py-3">Team</th>
                  <th className="px-5 py-3">Size</th>
                  <th className="px-5 py-3">Phone</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recipients.map((r) => (
                  <tr key={r.id} className="h-11 hover:bg-slate-50/70">
                    <td className="px-5 py-2 font-mono text-xs text-slate-600">
                      {r.qr_code_hash}
                    </td>
                    <td className="px-5 py-2 font-medium text-slate-900">
                      {r.full_name}
                    </td>
                    <td className="px-5 py-2 text-xs text-slate-600">
                      {r.role}
                      {r.segment_name ? ` · ${r.segment_name}` : ''}
                    </td>
                    <td className="px-5 py-2 text-xs text-slate-600">
                      {r.team_name || '—'}
                    </td>
                    <td className="px-5 py-2 font-mono text-xs font-semibold text-slate-900">
                      {r.tshirt_size}
                    </td>
                    <td className="px-5 py-2 font-mono text-xs text-slate-600">
                      {r.phone}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeSubTab === 'staff' && (
        <div className="space-y-4">
          <div className="border border-slate-200 bg-white p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Shield className="h-4 w-4 text-teal-700" />
              Firebase Staff Accounts &amp; Role Assignment
            </div>
            <p className="mt-1 text-xs text-slate-600">
              New Google sign-ins default to Volunteer access. Admins can promote or demote staff accounts in real time.
            </p>
          </div>

          <div className="overflow-x-auto border border-slate-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
                  <th className="px-5 py-3">Staff Name</th>
                  <th className="px-5 py-3">Email</th>
                  <th className="px-5 py-3">Role</th>
                  <th className="px-5 py-3 text-right">Access Control</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {staffUsers.map((u) => {
                  const isSelf = u.uid === currentUser.uid;
                  return (
                    <tr key={u.uid} className="h-12 hover:bg-slate-50/70">
                      <td className="px-5 py-2.5 font-medium text-slate-900">
                        {u.full_name}
                        {isSelf ? ' (You)' : ''}
                      </td>
                      <td className="px-5 py-2.5 font-mono text-xs text-slate-600">
                        {u.email}
                      </td>
                      <td className="px-5 py-2.5 font-mono text-xs font-semibold text-slate-800">
                        {u.role}
                      </td>
                      <td className="px-5 py-2.5 text-right">
                        {isSelf ? (
                          <span className="text-xs text-slate-400">
                            Active Session
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              handleRoleChange(
                                u,
                                u.role === 'ADMIN' ? 'VOLUNTEER' : 'ADMIN',
                              )
                            }
                            className="border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                          >
                            {u.role === 'ADMIN'
                              ? 'Set as Volunteer'
                              : 'Promote to Admin'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
