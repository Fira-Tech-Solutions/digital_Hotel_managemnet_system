import React, { useState } from 'react';
import { 
  Search, 
  Plus, 
  Edit3, 
  Trash2, 
  Check, 
  X, 
  UtensilsCrossed, 
  Image as ImageIcon,
  SlidersHorizontal,
  UploadCloud,
  Loader2,
  Clock,
  Star,
  Eye,
  EyeOff
} from 'lucide-react';
import { CategoryInfo, Department, MenuCustomizationGroup, MenuItem } from '../types';
import { uploadImageFile } from '../lib/upload';

const DIETARY_TAG_OPTIONS: { value: string; label: string }[] = [
  { value: 'VEGETARIAN', label: 'Vegetarian' },
  { value: 'VEGAN', label: 'Vegan' },
  { value: 'GLUTEN_FREE', label: 'Gluten Free' },
  { value: 'SPICY', label: 'Spicy' },
  { value: 'NUT_FREE', label: 'Nut Free' },
  { value: 'HALAL', label: 'Halal' },
];

interface MenuScreenProps {
  categories: CategoryInfo[];
  menuItems: MenuItem[];
  departments?: Department[];
  onToggleAvailability: (itemId: string) => void;
  onSaveMenuItem: (item: Partial<MenuItem> & { id?: string }) => void;
  onDeleteMenuItem: (itemId: string) => void;
  onAddCategory: (categoryName: string) => void;
  onUpdateCategory?: (categoryId: string, data: { name?: string; isActive?: boolean }) => void;
  onDeleteCategory?: (categoryId: string) => void;
}

export const MenuScreen: React.FC<MenuScreenProps> = ({
  categories,
  menuItems,
  departments = [],
  onToggleAvailability,
  onSaveMenuItem,
  onDeleteMenuItem,
  onAddCategory,
  onUpdateCategory,
  onDeleteCategory,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  
  // Modal states
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Partial<MenuItem> | null>(null);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<CategoryInfo | null>(null);
  const [newCatName, setNewCatName] = useState('');
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploadProvider, setUploadProvider] = useState<string | null>(null);

  const handleDishImageUpload = async (file: File) => {
    setUploadError(null);
    setIsUploadingImage(true);
    try {
      const res = await uploadImageFile(file, 'menu');
      setEditingItem((prev) => (prev ? { ...prev, image: res.url } : prev));
      setUploadProvider(res.provider);
    } catch (err: any) {
      setUploadError(err?.message || 'Image upload failed.');
    } finally {
      setIsUploadingImage(false);
    }
  };

  // Filter items
  const filteredItems = menuItems.filter((item) => {
    const matchesCategory = selectedCategory === 'All' || item.category === selectedCategory;
    const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.description && item.description.toLowerCase().includes(searchQuery.toLowerCase()));
    return matchesCategory && matchesSearch;
  });

  const handleOpenAdd = () => {
    const activeCategory =
      selectedCategory === 'All'
        ? categories[0]
        : categories.find((c) => c.name === selectedCategory) || categories[0];

    setUploadProvider(null);
    setUploadError(null);
    setEditingItem({
      name: '',
      category: activeCategory?.name || 'Mains',
      categoryId: activeCategory?.id,
      departmentId: departments[0]?.id || null,
      price: 0,
      image: '',
      isAvailable: true,
      isChefSpecial: false,
      prepTimeMins: 15,
      sortOrder: menuItems.length,
      station: departments[0]?.name || 'Main Kitchen',
      description: '',
      allergens: [],
      tags: [],
      customizationGroups: [],
    });
    setIsEditModalOpen(true);
  };

  const handleOpenEdit = (item: MenuItem) => {
    setUploadProvider(item.image?.includes('res.cloudinary.com') ? 'cloudinary' : null);
    setUploadError(null);
    setEditingItem({
      ...item,
      allergens: [...(item.allergens || [])],
      customizationGroups: (item.customizationGroups || []).map((g) => ({
        ...g,
        options: (g.options || []).map((o) => ({ ...o })),
      })),
    });
    setIsEditModalOpen(true);
  };

  const toggleDietaryTag = (tag: string) => {
    setEditingItem((prev) => {
      if (!prev) return prev;
      const current = prev.allergens || [];
      const next = current.includes(tag)
        ? current.filter((t) => t !== tag)
        : [...current, tag];
      return { ...prev, allergens: next };
    });
  };

  const addCustomizationGroup = (presetName = '', defaultOptions: { label: string; priceDelta: number }[] = []) => {
    setEditingItem((prev) => {
      if (!prev) return prev;
      const nextGroup: MenuCustomizationGroup = {
        name: presetName,
        isRequired: presetName.toLowerCase().includes('temp') || presetName.toLowerCase().includes('size'),
        allowMultiple: presetName.toLowerCase().includes('extra'),
        options:
          defaultOptions.length > 0
            ? defaultOptions
            : [{ label: '', priceDelta: 0 }],
      };
      return {
        ...prev,
        customizationGroups: [...(prev.customizationGroups || []), nextGroup],
      };
    });
  };

  const updateCustomizationGroup = (idx: number, patch: Partial<MenuCustomizationGroup>) => {
    setEditingItem((prev) => {
      if (!prev) return prev;
      const next = [...(prev.customizationGroups || [])];
      next[idx] = { ...next[idx], ...patch };
      return { ...prev, customizationGroups: next };
    });
  };

  const removeCustomizationGroup = (idx: number) => {
    setEditingItem((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        customizationGroups: (prev.customizationGroups || []).filter((_, i) => i !== idx),
      };
    });
  };

  const addGroupOption = (groupIdx: number) => {
    setEditingItem((prev) => {
      if (!prev) return prev;
      const next = [...(prev.customizationGroups || [])];
      next[groupIdx] = {
        ...next[groupIdx],
        options: [...(next[groupIdx].options || []), { label: '', priceDelta: 0 }],
      };
      return { ...prev, customizationGroups: next };
    });
  };

  const updateGroupOption = (
    groupIdx: number,
    optIdx: number,
    patch: { label?: string; priceDelta?: number }
  ) => {
    setEditingItem((prev) => {
      if (!prev) return prev;
      const next = [...(prev.customizationGroups || [])];
      const opts = [...(next[groupIdx].options || [])];
      opts[optIdx] = { ...opts[optIdx], ...patch };
      next[groupIdx] = { ...next[groupIdx], options: opts };
      return { ...prev, customizationGroups: next };
    });
  };

  const removeGroupOption = (groupIdx: number, optIdx: number) => {
    setEditingItem((prev) => {
      if (!prev) return prev;
      const next = [...(prev.customizationGroups || [])];
      next[groupIdx] = {
        ...next[groupIdx],
        options: (next[groupIdx].options || []).filter((_, i) => i !== optIdx),
      };
      return { ...prev, customizationGroups: next };
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingItem && editingItem.name) {
      onSaveMenuItem(editingItem);
      setIsEditModalOpen(false);
      setEditingItem(null);
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-[#F4F5F2] text-[#1F2912] overflow-hidden">
      {/* Top Search and Bar */}
      <div className="p-4 sm:p-6 border-b border-[#3D4F24]/15 flex flex-wrap items-center justify-between gap-4 bg-[#F4F5F2]/50">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-[#5A634A]" />
          <input
            type="text"
            id="input-menu-search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search menu items, ingredients, stations..."
            className="w-full pl-10 pr-4 py-2 bg-white border border-[#3D4F24]/15 rounded-xl text-xs sm:text-sm text-[#1F2912] placeholder-[#5A634A]/60 focus:outline-none focus:border-[#3D4F24]"
          />
        </div>

        <div className="flex items-center gap-3">
          <button
            id="btn-add-menu-item"
            onClick={handleOpenAdd}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#E59A1C] hover:bg-[#3D4F24] hover:text-white text-[#1F2912] shadow-md shadow-amber-500/20 transition-all cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add New Item</span>
          </button>
        </div>
      </div>

      {/* Main split view: Categories on Left, Items Grid on Right */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden min-h-0">
        {/* Left Categories Sidebar */}
        <div className="w-full md:w-64 border-b md:border-b-0 md:border-r border-[#3D4F24]/15 bg-[#14181F] p-4 flex flex-col overflow-y-auto">
          <div className="flex items-center justify-between mb-3 px-1">
            <span className="text-xs font-bold uppercase tracking-wider text-[#5A634A]">
              Categories
            </span>
            <button
              onClick={() => {
                setEditingCategory(null);
                setNewCatName('');
                setIsCategoryModalOpen(true);
              }}
              className="p-1 rounded-lg text-[#5A634A] hover:text-[#C27B0E] hover:bg-[#F4F5F2] text-xs"
              title="Add Category"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-1 flex-1">
            <button
              onClick={() => setSelectedCategory('All')}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                selectedCategory === 'All'
                  ? 'bg-[#E59A1C] text-[#1F2912] shadow-md'
                  : 'text-[#3D4F24] hover:bg-[#F4F5F2]'
              }`}
            >
              <span>All Categories</span>
              <span className={`text-[11px] font-mono px-1.5 py-0.5 rounded-md ${
                selectedCategory === 'All' ? 'bg-[#F4F5F2] text-[#1F2912]' : 'bg-[#F4F5F2] text-[#5A634A]'
              }`}>
                {menuItems.length}
              </span>
            </button>

            {categories.map((cat) => {
              const isActive = selectedCategory === cat.name;
              const count = menuItems.filter((i) => i.category === cat.name).length;

              return (
                <div key={cat.id} className="group/cat flex items-center gap-1">
                  <button
                    id={`cat-btn-${cat.name.toLowerCase()}`}
                    onClick={() => setSelectedCategory(cat.name)}
                    className={`flex-1 flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-all ${
                      isActive
                        ? 'bg-[#E59A1C] text-[#1F2912] shadow-md'
                        : 'text-[#3D4F24] hover:bg-[#F4F5F2]'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      <span className="truncate">{cat.name}</span>
                      {cat.isActive === false && (
                        <EyeOff className="w-3 h-3 opacity-70 shrink-0" />
                      )}
                    </span>
                    <span className={`text-[11px] font-mono px-1.5 py-0.5 rounded-md ${
                      isActive ? 'bg-[#F4F5F2] text-[#1F2912]' : 'bg-[#F4F5F2] text-[#5A634A]'
                    }`}>
                      {count}
                    </span>
                  </button>
                  {(onUpdateCategory || onDeleteCategory) && (
                    <div className="hidden group-hover/cat:flex items-center shrink-0">
                      {onUpdateCategory && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCategory(cat);
                            setNewCatName(cat.name);
                            setIsCategoryModalOpen(true);
                          }}
                          className="p-1.5 rounded-lg text-[#5A634A] hover:text-[#C27B0E] hover:bg-[#F4F5F2]"
                          title="Rename or toggle category"
                        >
                          <Edit3 className="w-3 h-3" />
                        </button>
                      )}
                      {onDeleteCategory && count === 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            if (selectedCategory === cat.name) setSelectedCategory('All');
                            onDeleteCategory(cat.id);
                          }}
                          className="p-1.5 rounded-lg text-[#5A634A] hover:text-red-600 hover:bg-[#F4F5F2]"
                          title="Delete empty category"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Main Grid */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="flex items-center justify-between mb-6 pb-2 border-b border-[#3D4F24]/15">
            <div>
              <h2 className="text-lg font-bold text-[#1F2912] tracking-tight">
                {selectedCategory}
              </h2>
              <p className="text-xs text-[#5A634A] mt-0.5">
                Manage items, 86 availability, stations, and allergens in the {selectedCategory} category.
              </p>
            </div>

            <span className="text-xs text-[#5A634A] font-mono">
              {filteredItems.length} items found
            </span>
          </div>

          {/* Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {filteredItems.map((item) => {
              const isSoldOut = !item.isAvailable || item.isSoldOut;

              return (
                <div
                  key={item.id}
                  id={`menu-card-${item.id}`}
                  className={`rounded-2xl bg-white border overflow-hidden transition-all flex flex-col justify-between group ${
                    isSoldOut 
                      ? 'border-red-500/30 opacity-80' 
                      : 'border-[#3D4F24]/15 hover:border-[#3D4F24]/35 hover:shadow-lg'
                  }`}
                >
                  {/* Image Container with Badge and SOLD OUT overlay */}
                  <div className="relative h-44 w-full bg-white overflow-hidden flex items-center justify-center">
                    {item.image ? (
                      <img 
                        src={item.image} 
                        alt={item.name} 
                        className="w-full h-full object-cover" 
                      />
                    ) : (
                      <UtensilsCrossed className="w-10 h-10 text-slate-700" />
                    )}
                    
                    {/* Category pill */}
                    <span className="absolute top-3 left-3 px-2 py-0.5 rounded-md bg-[#F4F5F2] backdrop-blur-sm text-[10px] font-bold text-[#C27B0E] uppercase tracking-wider border border-[#E59A1C]/35">
                      {item.category}
                    </span>

                    {/* Quick Edit/Delete buttons on hover */}
                    <div className="absolute top-3 right-3 flex items-center gap-1">
                      <button
                        onClick={() => handleOpenEdit(item)}
                        className="p-1.5 rounded-lg bg-[#F4F5F2] text-[#3D4F24] hover:text-[#C27B0E] hover:bg-white transition-colors shadow-sm"
                        title="Edit Item"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => onDeleteMenuItem(item.id)}
                        className="p-1.5 rounded-lg bg-[#F4F5F2] text-[#3D4F24] hover:text-red-600 hover:bg-white transition-colors shadow-sm"
                        title="Delete Item"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    {/* SOLD OUT Banner Overlay */}
                    {isSoldOut && (
                      <div className="absolute inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center">
                        <div className="px-4 py-1.5 rounded-xl bg-red-600/90 border border-red-400 text-white font-extrabold text-xs tracking-widest uppercase shadow-lg transform -rotate-6">
                          SOLD OUT (86)
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Body Content */}
                  <div className="p-4 flex-1 flex flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-1.5">
                        <h3 className="text-sm font-bold text-[#1F2912] leading-snug">
                          {item.name}
                        </h3>
                        <span className="text-sm font-extrabold text-[#C27B0E] font-mono shrink-0">
                          ETB {item.price.toFixed(2)}
                        </span>
                      </div>

                      <p className="text-xs text-[#5A634A] line-clamp-2 leading-relaxed mb-3">
                        {item.description || 'No description added.'}
                      </p>

                      {/* Station, prep time, special, customizations, and dietary tags */}
                      <div className="flex flex-wrap items-center gap-1.5 mb-3">
                        <span className="px-2 py-0.5 rounded bg-[#F4F5F2] text-[10px] font-medium text-[#3D4F24]">
                          {item.departmentName || item.station}
                        </span>
                        {typeof item.prepTimeMins === 'number' && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/10 text-[10px] font-medium text-sky-300 border border-sky-500/20">
                            <Clock className="w-2.5 h-2.5" />
                            {item.prepTimeMins}m
                          </span>
                        )}
                        {item.isChefSpecial && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#E59A1C]/15 text-[10px] font-bold text-[#C27B0E] border border-[#E59A1C]/35">
                            <Star className="w-2.5 h-2.5 fill-amber-400 text-[#C27B0E]" />
                            Chef Special
                          </span>
                        )}
                        {item.customizationGroups && item.customizationGroups.length > 0 && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-violet-500/10 text-[10px] font-medium text-violet-300 border border-violet-500/20">
                            <SlidersHorizontal className="w-2.5 h-2.5" />
                            {item.customizationGroups.length} option group{item.customizationGroups.length > 1 ? 's' : ''}
                          </span>
                        )}
                        {item.allergens && item.allergens.map((alg) => (
                          <span key={alg} className="px-1.5 py-0.5 rounded bg-[#E59A1C]/15 text-[10px] text-[#C27B0E] border border-[#E59A1C]/35">
                            {alg.replace(/_/g, ' ')}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* Availability Switch Toggle */}
                    <div className="pt-3 border-t border-[#3D4F24]/15 flex items-center justify-between">
                      <span className="text-xs text-[#5A634A] font-medium">
                        Availability Status
                      </span>

                      <button
                        onClick={() => onToggleAvailability(item.id)}
                        className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border transition-all ${
                          !isSoldOut
                            ? 'bg-emerald-500/10 text-[#5D7430] border-emerald-500/30 hover:bg-emerald-500/20'
                            : 'bg-red-500/10 text-red-600 border-red-500/30 hover:bg-red-500/20'
                        }`}
                      >
                        <span className={`w-2 h-2 rounded-full ${!isSoldOut ? 'bg-emerald-400' : 'bg-red-400'}`} />
                        <span>{!isSoldOut ? 'Available' : 'Sold Out'}</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Edit / Add Item Modal */}
      {isEditModalOpen && editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-2xl bg-[#151921] border border-[#3D4F24]/20 rounded-2xl shadow-2xl overflow-hidden p-6 text-[#1F2912] max-h-[92vh] flex flex-col">
            <div className="flex items-center justify-between pb-4 border-b border-[#3D4F24]/15">
              <h3 className="text-base font-bold text-[#1F2912]">
                {editingItem.id ? 'Edit Menu Dish Details' : 'Create New Menu Dish'}
              </h3>
              <button onClick={() => setIsEditModalOpen(false)} className="text-[#5A634A] hover:text-[#1F2912]">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 pt-4 overflow-y-auto pr-1 flex-1">
              <div>
                <label className="block text-xs font-semibold text-[#3D4F24] mb-1">Dish Name</label>
                <input
                  type="text"
                  required
                  value={editingItem.name || ''}
                  onChange={(e) => setEditingItem({ ...editingItem, name: e.target.value })}
                  placeholder="e.g. Doro Wat, Special Tibs, Fresh Mango Spritz"
                  className="w-full px-3.5 py-2 bg-white border border-[#3D4F24]/20 rounded-xl text-sm text-[#1F2912] focus:outline-none focus:border-[#3D4F24]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#3D4F24] mb-1">Category</label>
                  <select
                    value={editingItem.category || categories[0]?.name || ''}
                    onChange={(e) => {
                      const cat = categories.find((c) => c.name === e.target.value);
                      setEditingItem({
                        ...editingItem,
                        category: e.target.value,
                        categoryId: cat?.id,
                      });
                    }}
                    className="w-full px-3.5 py-2 bg-white border border-[#3D4F24]/20 rounded-xl text-sm text-[#1F2912] focus:outline-none focus:border-[#3D4F24] cursor-pointer"
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.name}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#3D4F24] mb-1">Price (ETB)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    required
                    value={editingItem.price ?? 0}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        price: e.target.value === '' ? 0 : parseFloat(e.target.value),
                      })
                    }
                    className="w-full px-3.5 py-2 bg-white border border-[#3D4F24]/20 rounded-xl text-sm text-[#1F2912] focus:outline-none focus:border-[#3D4F24] font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#3D4F24] mb-1">Prep Time (mins)</label>
                  <input
                    type="number"
                    min="0"
                    value={editingItem.prepTimeMins ?? ''}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        prepTimeMins: e.target.value === '' ? null : parseInt(e.target.value, 10),
                      })
                    }
                    placeholder="e.g. 15"
                    className="w-full px-3.5 py-2 bg-white border border-[#3D4F24]/20 rounded-xl text-sm text-[#1F2912] focus:outline-none focus:border-[#3D4F24] font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#3D4F24] mb-1">
                    Kitchen / Bar Routing Department
                  </label>
                  <select
                    value={editingItem.departmentId || ''}
                    onChange={(e) => {
                      const dept = departments.find((d) => d.id === e.target.value);
                      setEditingItem({
                        ...editingItem,
                        departmentId: e.target.value || null,
                        departmentName: dept?.name || '',
                        station: dept?.name || editingItem.station || 'Main Kitchen',
                      });
                    }}
                    className="w-full px-3.5 py-2 bg-white border border-[#3D4F24]/20 rounded-xl text-sm text-[#1F2912] focus:outline-none focus:border-[#3D4F24] cursor-pointer"
                  >
                    <option value="">Default Routing</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#3D4F24] mb-1">Display Sort Order</label>
                  <input
                    type="number"
                    value={editingItem.sortOrder ?? 0}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        sortOrder: e.target.value === '' ? 0 : parseInt(e.target.value, 10),
                      })
                    }
                    className="w-full px-3.5 py-2 bg-white border border-[#3D4F24]/20 rounded-xl text-sm text-[#1F2912] focus:outline-none focus:border-[#3D4F24] font-mono"
                  />
                </div>
              </div>

              {/* Availability & Chef Special Toggles */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setEditingItem({ ...editingItem, isAvailable: editingItem.isAvailable === false })
                  }
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-xs font-semibold transition-all ${
                    editingItem.isAvailable !== false
                      ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-700'
                      : 'bg-red-500/10 border-red-500/30 text-red-700'
                  }`}
                >
                  <span>Available on Guest Menu</span>
                  <span className="px-2 py-0.5 rounded bg-black/30">
                    {editingItem.isAvailable !== false ? 'Yes (In Stock)' : 'Sold Out (86)'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setEditingItem({ ...editingItem, isChefSpecial: !editingItem.isChefSpecial })
                  }
                  className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-xs font-semibold transition-all ${
                    editingItem.isChefSpecial
                      ? 'bg-[#E59A1C]/15 border-[#E59A1C]/35 text-[#C27B0E]'
                      : 'bg-white border-[#3D4F24]/20 text-[#5A634A] hover:text-[#1F2912]'
                  }`}
                >
                  <span className="flex items-center gap-1.5">
                    <Star className={`w-3.5 h-3.5 ${editingItem.isChefSpecial ? 'fill-amber-400 text-[#C27B0E]' : ''}`} />
                    Chef's Signature Special
                  </span>
                  <span className="px-2 py-0.5 rounded bg-black/30">
                    {editingItem.isChefSpecial ? 'Featured' : 'Standard'}
                  </span>
                </button>
              </div>

              {/* Dietary & Allergen Tags */}
              <div>
                <label className="block text-xs font-semibold text-[#3D4F24] mb-1.5">
                  Dietary & Allergen Tags
                </label>
                <div className="flex flex-wrap gap-2">
                  {DIETARY_TAG_OPTIONS.map((tag) => {
                    const selected = (editingItem.allergens || []).includes(tag.value);
                    return (
                      <button
                        key={tag.value}
                        type="button"
                        onClick={() => toggleDietaryTag(tag.value)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                          selected
                            ? 'bg-[#E59A1C] text-[#1F2912] border-amber-400'
                            : 'bg-white text-[#3D4F24] border-[#3D4F24]/20 hover:border-slate-500'
                        }`}
                      >
                        {selected && <Check className="w-3 h-3" />}
                        <span>{tag.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-[#3D4F24]">Dish Photo</label>
                  {uploadProvider && (
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-500/10 text-[#5D7430] border border-emerald-500/30">
                      Stored on {uploadProvider === 'cloudinary' ? 'Cloudinary CDN' : 'Local Storage'}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-3 mb-2">
                  {editingItem.image ? (
                    <div className="relative w-16 h-16 rounded-xl overflow-hidden border border-[#3D4F24]/20 shrink-0 bg-white">
                      <img src={editingItem.image} alt="Dish preview" className="w-full h-full object-cover" />
                      <button
                        type="button"
                        onClick={() => {
                          setEditingItem({ ...editingItem, image: '' });
                          setUploadProvider(null);
                        }}
                        className="absolute top-1 right-1 p-0.5 rounded-full bg-black/70 text-white hover:bg-red-500"
                        title="Remove image"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ) : (
                    <div className="w-16 h-16 rounded-xl border border-dashed border-[#3D4F24]/20 bg-white flex items-center justify-center text-[#5A634A] shrink-0">
                      <ImageIcon className="w-5 h-5" />
                    </div>
                  )}

                  <label className="flex-1 flex items-center justify-center gap-2 px-3.5 py-3 rounded-xl border border-dashed border-[#3D4F24]/20 hover:border-[#3D4F24]/60 bg-white text-xs font-semibold text-[#3D4F24] cursor-pointer transition-colors">
                    {isUploadingImage ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin text-[#C27B0E]" />
                        <span>Uploading to cloud...</span>
                      </>
                    ) : (
                      <>
                        <UploadCloud className="w-4 h-4 text-[#C27B0E]" />
                        <span>Upload Image to Cloudinary (Max 5MB)</span>
                      </>
                    )}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                      className="hidden"
                      disabled={isUploadingImage}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleDishImageUpload(file);
                        e.target.value = '';
                      }}
                    />
                  </label>
                </div>

                {uploadError && (
                  <p className="text-[11px] text-red-600 mb-2">{uploadError}</p>
                )}

                <input
                  type="url"
                  value={editingItem.image || ''}
                  onChange={(e) => setEditingItem({ ...editingItem, image: e.target.value })}
                  placeholder="Or paste image URL (https://res.cloudinary.com/...)"
                  className="w-full px-3.5 py-2 bg-white border border-[#3D4F24]/20 rounded-xl text-xs text-[#1F2912] focus:outline-none focus:border-[#3D4F24]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3D4F24] mb-1">Culinary Description</label>
                <textarea
                  rows={2}
                  value={editingItem.description || ''}
                  onChange={(e) => setEditingItem({ ...editingItem, description: e.target.value })}
                  placeholder="Describe ingredients, cooking techniques, pairings, and allergens..."
                  className="w-full px-3.5 py-2 bg-white border border-[#3D4F24]/20 rounded-xl text-sm text-[#1F2912] focus:outline-none focus:border-[#3D4F24]"
                />
              </div>

              {/* Customization Groups Builder */}
              <div className="pt-2 border-t border-[#3D4F24]/15 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <label className="block text-xs font-bold text-[#1F2912]">
                      Customization Options & Portions
                    </label>
                    <p className="text-[11px] text-[#5A634A]">
                      Add sizes, spice levels, cooking temperatures, or paid extras (ETB).
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        addCustomizationGroup('Portion Size', [
                          { label: 'Regular', priceDelta: 0 },
                          { label: 'Large', priceDelta: 150 },
                        ])
                      }
                      className="px-2.5 py-1 rounded-lg bg-[#F4F5F2] hover:bg-[#3D4F24]/10 text-[11px] font-semibold text-[#1F2912]"
                    >
                      + Portion Size
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        addCustomizationGroup('Spice / Preparation', [
                          { label: 'Mild', priceDelta: 0 },
                          { label: 'Medium', priceDelta: 0 },
                          { label: 'Hot', priceDelta: 0 },
                        ])
                      }
                      className="px-2.5 py-1 rounded-lg bg-[#F4F5F2] hover:bg-[#3D4F24]/10 text-[11px] font-semibold text-[#1F2912]"
                    >
                      + Spice / Temp
                    </button>
                    <button
                      type="button"
                      onClick={() => addCustomizationGroup('', [{ label: '', priceDelta: 0 }])}
                      className="px-2.5 py-1 rounded-lg bg-[#E59A1C]/15 hover:bg-[#3D4F24] hover:text-white hover:border-[#3D4F24] border border-[#E59A1C]/35 text-[11px] font-semibold text-[#C27B0E] transition-colors cursor-pointer"
                    >
                      + Custom Group
                    </button>
                  </div>
                </div>

                {(editingItem.customizationGroups || []).map((group, gIdx) => (
                  <div
                    key={gIdx}
                    className="p-3 rounded-xl bg-white border border-[#3D4F24]/15 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={group.name}
                        onChange={(e) => updateCustomizationGroup(gIdx, { name: e.target.value })}
                        placeholder="Group name (e.g. Portion Size, Spice Level)"
                        className="flex-1 min-w-[160px] px-3 py-1.5 bg-[#F4F5F2] border border-[#3D4F24]/20 rounded-lg text-xs text-[#1F2912] focus:outline-none focus:border-[#3D4F24]"
                      />
                      <label className="inline-flex items-center gap-1.5 text-[11px] text-[#3D4F24] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={group.isRequired}
                          onChange={(e) =>
                            updateCustomizationGroup(gIdx, { isRequired: e.target.checked })
                          }
                          className="rounded border-[#3D4F24]/25 bg-[#F4F5F2] text-amber-500"
                        />
                        Required
                      </label>
                      <label className="inline-flex items-center gap-1.5 text-[11px] text-[#3D4F24] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={group.allowMultiple}
                          onChange={(e) =>
                            updateCustomizationGroup(gIdx, { allowMultiple: e.target.checked })
                          }
                          className="rounded border-[#3D4F24]/25 bg-[#F4F5F2] text-amber-500"
                        />
                        Multi-select
                      </label>
                      <button
                        type="button"
                        onClick={() => removeCustomizationGroup(gIdx)}
                        className="p-1 rounded-lg text-[#5A634A] hover:text-red-600 hover:bg-[#F4F5F2]"
                        title="Remove group"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="space-y-1.5 pl-2 border-l-2 border-[#3D4F24]/15">
                      {group.options.map((opt, oIdx) => (
                        <div key={oIdx} className="flex items-center gap-2">
                          <input
                            type="text"
                            value={opt.label}
                            onChange={(e) =>
                              updateGroupOption(gIdx, oIdx, { label: e.target.value })
                            }
                            placeholder="Option label (e.g. Medium Rare, Extra Injera)"
                            className="flex-1 px-2.5 py-1.5 bg-[#F4F5F2] border border-[#3D4F24]/20 rounded-lg text-xs text-[#1F2912] focus:outline-none focus:border-[#3D4F24]"
                          />
                          <div className="flex items-center gap-1">
                            <span className="text-[10px] text-[#5A634A] font-mono">+ETB</span>
                            <input
                              type="number"
                              step="1"
                              min="0"
                              value={opt.priceDelta}
                              onChange={(e) =>
                                updateGroupOption(gIdx, oIdx, {
                                  priceDelta:
                                    e.target.value === '' ? 0 : parseFloat(e.target.value),
                                })
                              }
                              className="w-20 px-2 py-1.5 bg-[#F4F5F2] border border-[#3D4F24]/20 rounded-lg text-xs text-[#1F2912] font-mono focus:outline-none focus:border-[#3D4F24]"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() => removeGroupOption(gIdx, oIdx)}
                            className="p-1 text-[#5A634A] hover:text-red-600"
                            title="Remove option"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() => addGroupOption(gIdx)}
                        className="text-[11px] font-semibold text-[#C27B0E] hover:text-[#C27B0E] pt-0.5"
                      >
                        + Add Option
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-2 flex items-center justify-end gap-3 border-t border-[#3D4F24]/15">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-[#5A634A] hover:text-[#1F2912]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-[#E59A1C] hover:bg-[#3D4F24] hover:text-white text-[#1F2912] font-bold text-xs rounded-xl shadow-md cursor-pointer"
                >
                  Save Dish
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add / Edit Category Modal */}
      {isCategoryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
          <div className="w-full max-w-sm bg-[#151921] border border-[#3D4F24]/20 rounded-2xl p-5 text-[#1F2912]">
            <h3 className="text-sm font-bold text-[#1F2912] mb-3">
              {editingCategory ? 'Edit Menu Category' : 'Add Menu Category'}
            </h3>
            <input
              type="text"
              autoFocus
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="e.g. Tasting Menus, Ethiopian Breakfast"
              className="w-full px-3.5 py-2 bg-white border border-[#3D4F24]/20 rounded-xl text-sm text-[#1F2912] mb-3 focus:outline-none focus:border-[#3D4F24]"
            />
            {editingCategory && onUpdateCategory && (
              <button
                type="button"
                onClick={() => {
                  onUpdateCategory(editingCategory.id, {
                    isActive: editingCategory.isActive === false,
                  });
                  setEditingCategory((prev) =>
                    prev ? { ...prev, isActive: prev.isActive === false } : prev
                  );
                }}
                className="w-full mb-4 flex items-center justify-between px-3 py-2 rounded-xl bg-white border border-[#3D4F24]/20 text-xs text-[#3D4F24] hover:border-[#3D4F24]/35"
              >
                <span className="flex items-center gap-2">
                  {editingCategory.isActive !== false ? (
                    <Eye className="w-3.5 h-3.5 text-[#5D7430]" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5 text-[#5A634A]" />
                  )}
                  Visible on Guest Menu
                </span>
                <span className="font-semibold">
                  {editingCategory.isActive !== false ? 'Visible' : 'Hidden'}
                </span>
              </button>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsCategoryModalOpen(false);
                  setEditingCategory(null);
                  setNewCatName('');
                }}
                className="px-3 py-1.5 text-xs text-[#5A634A] hover:text-[#1F2912]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  if (newCatName.trim()) {
                    if (editingCategory && onUpdateCategory) {
                      onUpdateCategory(editingCategory.id, { name: newCatName.trim() });
                      if (selectedCategory === editingCategory.name) {
                        setSelectedCategory(newCatName.trim());
                      }
                    } else {
                      onAddCategory(newCatName.trim());
                    }
                    setNewCatName('');
                    setEditingCategory(null);
                    setIsCategoryModalOpen(false);
                  }
                }}
                className="px-4 py-1.5 bg-[#E59A1C] text-[#1F2912] font-bold text-xs rounded-xl"
              >
                {editingCategory ? 'Save Category' : 'Add Category'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
