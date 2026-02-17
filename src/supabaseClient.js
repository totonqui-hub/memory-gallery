import { createClient } from '@supabase/supabase-js'

// Get these values from: https://supabase.com/dashboard/project/_/settings/api
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://your-project.supabase.co'
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'your-anon-key'

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

// Storage bucket name
export const STORAGE_BUCKET = import.meta.env.VITE_SUPABASE_BUCKET || 'gallery-files'

// Helper functions
export const uploadFile = async (file, folder = 'uploads') => {
  const fileName = `${Date.now()}-${file.name}`
  const filePath = `${folder}/${fileName}`
  
  const { data, error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .upload(filePath, file)
  
  if (error) throw error
  
  // Get public URL
  const { data: { publicUrl } } = supabase.storage
    .from(STORAGE_BUCKET)
    .getPublicUrl(filePath)
  
  return publicUrl
}

export const deleteFile = async (filePath) => {
  const { error } = await supabase.storage
    .from(STORAGE_BUCKET)
    .remove([filePath])
  
  if (error) throw error
}
