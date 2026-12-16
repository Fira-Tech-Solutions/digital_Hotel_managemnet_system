import React, { useState } from 'react';
import {
  BedDouble,
  Plus,
  Edit3,
  Users,
  Maximize2,
  UploadCloud,
  Loader2,
  X,
  Image as ImageIcon,
  Globe,
  CheckCircle2,
} from 'lucide-react';
import { RoomOption, RoomTypeConfig } from '../types';
import { uploadImageFile } from '../lib/upload';

interface RoomsScreenProps {
  roomTypes: RoomTypeConfig[];
  rooms: RoomOption[];
  onSaveRoomType: (data: Partial<RoomTypeConfig> & { id?: string }) => Promise<void>;
  onCreateRoom: (data: { roomTypeId: string; number: string; floor?: number }) => Promise<void>;
  onUpdateRoomStatus: (roomId: string, status: string) => Promise<void>;
}

const ROOM_STATUS_OPTIONS = [
  'READY',
  'OCCUPIED',
  'DIRTY',
  'CLEANING',
  'INSPECTED',
  'MAINTENANCE',
  'OUT_OF_ORDER',
];

export const RoomsScreen: React.FC<RoomsScreenProps> = ({
  roomTypes,
  rooms,
  onSaveRoomType,
  onCreateRoom,
  onUpdateRoomStatus,
}) => {
  const [activeTab, setActiveTab] = useState<'types' | 'units'>('types');
  const [isTypeModalOpen, setIsTypeModalOpen] = useState(false);
  const [editingType, setEditingType] = useState<Partial<RoomTypeConfig> | null>(null);
  const [amenitiesInput, setAmenitiesInput] = useState('');
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isSavingType, setIsSavingType] = useState(false);

  const [isUnitModalOpen, setIsUnitModalOpen] = useState(false);
  const [newRoomNumber, setNewRoomNumber] = useState('');
  const [newRoomFloor, setNewRoomFloor] = useState('1');
  const [newRoomTypeId, setNewRoomTypeId] = useState('');

  const openAddType = () => {
    setEditingType({
      name: '',
      description: '',
      basePrice: 3500,
      maxCapacity: 2,
      bedType: 'King',
      sizeSqm: 40,
      amenities: ['Free Wi-Fi', 'Breakfast Included', 'Air Conditioning'],
      images: [],
    });
    setAmenitiesInput('Free Wi-Fi, Breakfast Included, Air Conditioning');
    setImageUrlInput('');
    setUploadError(null);
    setIsTypeModalOpen(true);
  };

  const openEditType = (rt: RoomTypeConfig) => {
    setEditingType({ ...rt, images: [...(rt.images || [])] });
    setAmenitiesInput((rt.amenities || []).join(', '));
    setImageUrlInput(rt.images?.[0] || '');
    setUploadError(null);
    setIsTypeModalOpen(true);
  };

  const handleImageUpload = async (file: File) => {
    setUploadError(null);
    setIsUploading(true);
    try {
      const res = await uploadImageFile(file, 'rooms');
      setImageUrlInput(res.url);
      setEditingType((prev) =>
        prev ? { ...prev, images: [res.url, ...(prev.images || []).slice(1)] } : prev
      );
    } catch (err: any) {
      setUploadError(err?.message || 'Upload failed');
    } finally {
      setIsUploading(false);
    }
  };

  const handleSaveTypeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingType?.name?.trim()) return;
    setIsSavingType(true);
    try {
      const parsedAmenities = amenitiesInput
        .split(',')
        .map((a) => a.trim())
        .filter(Boolean);
      const nextImages = imageUrlInput.trim()
        ? [imageUrlInput.trim(), ...(editingType.images || []).filter((u) => u !== imageUrlInput.trim())]
        : (editingType.images || []);

      await onSaveRoomType({
        id: editingType.id,
        name: editingType.name.trim(),
        description: editingType.description || '',
        basePrice: Number(editingType.basePrice) || 0,
        maxCapacity: Number(editingType.maxCapacity) || 2,
        bedType: editingType.bedType || 'King',
        sizeSqm: editingType.sizeSqm ? Number(editingType.sizeSqm) : undefined,
        amenities: parsedAmenities,
        images: nextImages,
      });
      setIsTypeModalOpen(false);
      setEditingType(null);
    } finally {
      setIsSavingType(false);
    }
  };

  const handleAddUnitSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const rtId = newRoomTypeId || roomTypes[0]?.id;
    if (!newRoomNumber.trim() || !rtId) return;
    await onCreateRoom({
      roomTypeId: rtId,
      number: newRoomNumber.trim(),
      floor: newRoomFloor ? Number(newRoomFloor) : undefined,
    });
    setNewRoomNumber('');
    setIsUnitModalOpen(false);
  };

  return (
    <div className="flex-1 overflow-y-auto bg-[#F4F5F2] text-[#1F2912] p-4 sm:p-6 lg:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#3D4F24]/15">
        <div>
          <h2 className="text-xl font-bold text-[#1F2912] tracking-tight">
            Rooms, Suites &amp; Portfolio Inventory
          </h2>
          <p className="text-xs text-[#5A634A] mt-0.5 flex items-center gap-1.5">
            <Globe className="w-3.5 h-3.5 text-[#5D7430]" />
            <span>
              Room types, ETB nightly rates, amenities, and Cloudinary photos sync live to the public website &amp; booking portal.
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="flex items-center p-1 rounded-xl bg-white border border-[#3D4F24]/15">
            <button
              type="button"
              onClick={() => setActiveTab('types')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                activeTab === 'types'
                  ? 'bg-[#E59A1C] text-[#1F2912] shadow'
                  : 'text-[#5A634A] hover:text-[#1F2912]'
              }`}
            >
              Room Types ({roomTypes.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('units')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                activeTab === 'units'
                  ? 'bg-[#E59A1C] text-[#1F2912] shadow'
                  : 'text-[#5A634A] hover:text-[#1F2912]'
              }`}
            >
              Room Units ({rooms.length})
            </button>
          </div>

          {activeTab === 'types' ? (
            <button
              type="button"
              onClick={openAddType}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#E59A1C] hover:bg-[#3D4F24] hover:text-white text-[#1F2912] shadow-md shadow-amber-500/20 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Room Type</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setNewRoomTypeId(roomTypes[0]?.id || '');
                setIsUnitModalOpen(true);
              }}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#E59A1C] hover:bg-[#3D4F24] hover:text-white text-[#1F2912] shadow-md shadow-amber-500/20 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Room Unit</span>
            </button>
          )}
        </div>
      </div>

      {activeTab === 'types' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {roomTypes.map((rt) => (
            <div
              key={rt.id}
              className="rounded-2xl bg-white border border-[#3D4F24]/15 hover:border-[#3D4F24]/35 overflow-hidden flex flex-col justify-between transition-all shadow-lg"
            >
              <div>
                <div className="relative h-48 bg-white overflow-hidden flex items-center justify-center">
                  {rt.images?.[0] ? (
                    <img
                      src={rt.images[0]}
                      alt={rt.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <BedDouble className="w-10 h-10 text-slate-700" />
                  )}
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-[#F4F5F2] text-[10px] font-bold text-[#C27B0E] border border-[#E59A1C]/35">
                    {rt.roomCount ?? 0} units
                  </span>
                  <button
                    type="button"
                    onClick={() => openEditType(rt)}
                    className="absolute top-3 right-3 p-2 rounded-lg bg-[#F4F5F2] text-[#1F2912] hover:text-[#C27B0E] border border-[#3D4F24]/20 cursor-pointer"
                    title="Edit Room Type"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-base font-bold text-[#1F2912]">{rt.name}</h3>
                    <span className="text-sm font-extrabold text-[#C27B0E] font-mono shrink-0">
                      ETB {Number(rt.basePrice).toLocaleString()}/night
                    </span>
                  </div>

                  <p className="text-xs text-[#5A634A] line-clamp-2">
                    {rt.description || 'No description added yet.'}
                  </p>

                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#3D4F24]">
                    {rt.bedType && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#F4F5F2]">
                        <BedDouble className="w-3 h-3 text-[#C27B0E]" />
                        {rt.bedType}
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#F4F5F2]">
                      <Users className="w-3 h-3 text-[#C27B0E]" />
                      {rt.maxCapacity} guests
                    </span>
                    {rt.sizeSqm && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#F4F5F2]">
                        <Maximize2 className="w-3 h-3 text-[#C27B0E]" />
                        {rt.sizeSqm} m²
                      </span>
                    )}
                  </div>

                  {rt.amenities && rt.amenities.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-1">
                      {rt.amenities.slice(0, 5).map((a) => (
                        <span
                          key={a}
                          className="px-2 py-0.5 rounded bg-white border border-[#3D4F24]/15 text-[10px] text-[#5A634A]"
                        >
                          {a.replace(/_/g, ' ')}
                        </span>
                      ))}
                      {rt.amenities.length > 5 && (
                        <span className="text-[10px] text-[#5A634A] px-1">
                          +{rt.amenities.length - 5} more
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="px-5 py-3 border-t border-[#3D4F24]/15 flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 text-[#5D7430] font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Live on Website
                </span>
                <button
                  type="button"
                  onClick={() => openEditType(rt)}
                  className="text-[#C27B0E] hover:text-[#C27B0E] font-semibold cursor-pointer"
                >
                  Edit Details
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {rooms.map((room) => (
            <div
              key={room.id}
              className="p-4 rounded-2xl bg-white border border-[#3D4F24]/15 space-y-3"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h3 className="text-base font-bold text-[#1F2912] font-mono">
                    Room {room.number}
                  </h3>
                  <p className="text-xs text-[#5A634A]">
                    {room.roomTypeName} {room.floor != null ? `| Floor ${room.floor}` : ''}
                  </p>
                </div>
                <span className="text-xs font-mono text-[#C27B0E] font-bold">
                  ETB {room.basePrice.toLocaleString()}
                </span>
              </div>

              <select
                value={room.status}
                onChange={(e) => onUpdateRoomStatus(room.id, e.target.value)}
                className="w-full px-3 py-1.5 rounded-xl bg-white border border-[#3D4F24]/20 text-xs text-[#1F2912] focus:outline-none focus:border-[#3D4F24] cursor-pointer"
              >
                {ROOM_STATUS_OPTIONS.map((st) => (
                  <option key={st} value={st}>
                    {st.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
            </div>
          ))}
        </div>
      )}

      {/* Room Type Add/Edit Modal */}
      {isTypeModalOpen && editingType && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-xl bg-[#151921] border border-[#3D4F24]/20 rounded-2xl shadow-2xl p-6 text-[#1F2912] max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between pb-4 border-b border-[#3D4F24]/15">
              <h3 className="text-base font-bold text-[#1F2912]">
                {editingType.id ? 'Edit Room Type' : 'Create Room Type'}
              </h3>
              <button
                type="button"
                onClick={() => setIsTypeModalOpen(false)}
                className="text-[#5A634A] hover:text-[#1F2912]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveTypeSubmit} className="space-y-4 pt-4 overflow-y-auto pr-1 flex-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#3D4F24] mb-1">
                    Room / Suite Name
                  </label>
                  <input
                    type="text"
                    required
                    value={editingType.name || ''}
                    onChange={(e) => setEditingType({ ...editingType, name: e.target.value })}
                    placeholder="e.g. Executive Rift Suite"
                    className="w-full px-3.5 py-2 bg-white border border-[#3D4F24]/20 rounded-xl text-sm text-[#1F2912] focus:outline-none focus:border-[#3D4F24]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#3D4F24] mb-1">
                    Nightly Rate (ETB)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={editingType.basePrice ?? 0}
                    onChange={(e) =>
                      setEditingType({
                        ...editingType,
                        basePrice: e.target.value === '' ? 0 : parseFloat(e.target.value),
                      })
                    }
                    className="w-full px-3.5 py-2 bg-white border border-[#3D4F24]/20 rounded-xl text-sm text-[#1F2912] font-mono focus:outline-none focus:border-[#3D4F24]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#3D4F24] mb-1">Bed Type</label>
                  <input
                    type="text"
                    value={editingType.bedType || ''}
                    onChange={(e) => setEditingType({ ...editingType, bedType: e.target.value })}
                    placeholder="King / Twin"
                    className="w-full px-3 py-2 bg-white border border-[#3D4F24]/20 rounded-xl text-xs text-[#1F2912] focus:outline-none focus:border-[#3D4F24]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#3D4F24] mb-1">Max Guests</label>
                  <input
                    type="number"
                    min="1"
                    value={editingType.maxCapacity ?? 2}
                    onChange={(e) =>
                      setEditingType({
                        ...editingType,
                        maxCapacity: parseInt(e.target.value, 10) || 2,
                      })
                    }
                    className="w-full px-3 py-2 bg-white border border-[#3D4F24]/20 rounded-xl text-xs text-[#1F2912] font-mono focus:outline-none focus:border-[#3D4F24]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#3D4F24] mb-1">Size (m²)</label>
                  <input
                    type="number"
                    min="1"
                    value={editingType.sizeSqm ?? ''}
                    onChange={(e) =>
                      setEditingType({
                        ...editingType,
                        sizeSqm: e.target.value ? parseInt(e.target.value, 10) : undefined,
                      })
                    }
                    className="w-full px-3 py-2 bg-white border border-[#3D4F24]/20 rounded-xl text-xs text-[#1F2912] font-mono focus:outline-none focus:border-[#3D4F24]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3D4F24] mb-1">
                  Room Cover Photo (Cloudinary CDN)
                </label>
                <div className="flex items-center gap-3 mb-2">
                  {imageUrlInput ? (
                    <img
                      src={imageUrlInput}
                      alt="Room preview"
                      className="w-16 h-16 rounded-xl object-cover border border-[#3D4F24]/20 shrink-0"
                    />
                  ) : (
                    <div className="w-16 h-16 rounded-xl border border-dashed border-[#3D4F24]/20 flex items-center justify-center text-[#5A634A] shrink-0">
                      <ImageIcon className="w-5 h-5" />
                    </div>
                  )}
                  <label className="flex-1 flex items-center justify-center gap-2 px-3 py-3 rounded-xl border border-dashed border-[#3D4F24]/20 hover:border-[#3D4F24]/60 bg-white text-xs font-semibold text-[#3D4F24] cursor-pointer transition-colors">
                    {isUploading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin text-[#C27B0E]" />
                        <span>Uploading to Cloudinary...</span>
                      </>
                    ) : (
                      <>
                        <UploadCloud className="w-4 h-4 text-[#C27B0E]" />
                        <span>Upload Room Photo</span>
                      </>
                    )}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      disabled={isUploading}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) handleImageUpload(f);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>
                {uploadError && <p className="text-[11px] text-red-600 mb-1">{uploadError}</p>}
                <input
                  type="url"
                  value={imageUrlInput}
                  onChange={(e) => setImageUrlInput(e.target.value)}
                  placeholder="https://res.cloudinary.com/..."
                  className="w-full px-3.5 py-2 bg-white border border-[#3D4F24]/20 rounded-xl text-xs text-[#1F2912] font-mono focus:outline-none focus:border-[#3D4F24]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3D4F24] mb-1">
                  Amenities (comma-separated)
                </label>
                <input
                  type="text"
                  value={amenitiesInput}
                  onChange={(e) => setAmenitiesInput(e.target.value)}
                  placeholder="Wi-Fi, Balcony, King Bed, Smart TV, Jacuzzi"
                  className="w-full px-3.5 py-2 bg-white border border-[#3D4F24]/20 rounded-xl text-xs text-[#1F2912] focus:outline-none focus:border-[#3D4F24]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3D4F24] mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={editingType.description || ''}
                  onChange={(e) =>
                    setEditingType({ ...editingType, description: e.target.value })
                  }
                  placeholder="Describe layout, views, and guest privileges..."
                  className="w-full px-3.5 py-2 bg-white border border-[#3D4F24]/20 rounded-xl text-xs text-[#1F2912] focus:outline-none focus:border-[#3D4F24]"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2 border-t border-[#3D4F24]/15">
                <button
                  type="button"
                  onClick={() => setIsTypeModalOpen(false)}
                  className="px-4 py-2 text-xs text-[#5A634A] hover:text-[#1F2912]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingType}
                  className="px-5 py-2 bg-[#E59A1C] hover:bg-[#3D4F24] hover:text-white text-[#1F2912] font-bold text-xs rounded-xl cursor-pointer"
                >
                  {isSavingType ? 'Saving...' : 'Save Room Type'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Physical Room Modal */}
      {isUnitModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="w-full max-w-sm bg-[#151921] border border-[#3D4F24]/20 rounded-2xl p-5 text-[#1F2912]">
            <h3 className="text-sm font-bold text-[#1F2912] mb-4">Add Physical Room Unit</h3>
            <form onSubmit={handleAddUnitSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[#3D4F24] mb-1">Room Type</label>
                <select
                  value={newRoomTypeId}
                  onChange={(e) => setNewRoomTypeId(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-[#3D4F24]/20 rounded-xl text-xs text-[#1F2912]"
                >
                  {roomTypes.map((rt) => (
                    <option key={rt.id} value={rt.id}>
                      {rt.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#3D4F24] mb-1">Room Number</label>
                  <input
                    type="text"
                    required
                    value={newRoomNumber}
                    onChange={(e) => setNewRoomNumber(e.target.value)}
                    placeholder="e.g. 502"
                    className="w-full px-3 py-2 bg-white border border-[#3D4F24]/20 rounded-xl text-xs text-[#1F2912] font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#3D4F24] mb-1">Floor</label>
                  <input
                    type="number"
                    value={newRoomFloor}
                    onChange={(e) => setNewRoomFloor(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-[#3D4F24]/20 rounded-xl text-xs text-[#1F2912] font-mono"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsUnitModalOpen(false)}
                  className="px-3 py-1.5 text-xs text-[#5A634A]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-[#E59A1C] text-[#1F2912] font-bold text-xs rounded-xl"
                >
                  Create Room
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
