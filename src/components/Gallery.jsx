import { useState, useEffect, useCallback } from 'react'
import { img } from '../lib/imageOptimizer.js'
import {
  getGalleryPosts, uploadGalleryFile, deleteGalleryPost,
  toggleLike, getLikeCounts, getUserLikes, validateGalleryFile, getFileCategory
} from '../lib/gallery.js'
import {
  HeartRegular, Heart16Filled, DeleteRegular, AddRegular, DismissRegular,
  ChevronLeftRegular, ChevronRightRegular, PlayRegular, DocumentPdfRegular
} from '@fluentui/react-icons'
import { toast } from '../lib/share.js'

function FullscreenLightbox({ items, startIndex, onClose }) {
  const [idx, setIdx] = useState(startIndex || 0)
  
  useEffect(() => {
    document.body.style.overflow = 'hidden'
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowLeft') setIdx(i => Math.max(0, i - 1))
      if (e.key === 'ArrowRight') setIdx(i => Math.min(items.length - 1, i + 1))
    }
    window.addEventListener('keydown', handleKey)
    return () => {
      document.body.style.overflow = ''
      window.removeEventListener('keydown', handleKey)
    }
  }, [items.length, onClose])

  const item = items[idx]

  return (
    <div className="gal-lightbox" onClick={onClose} style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, 
      backgroundColor: 'rgba(0,0,0,0.9)', zIndex: 9999,
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center'
    }}>
      <button onClick={onClose} style={{ position: 'absolute', top: 20, right: 20, background: 'none', border: 'none', color: '#fff', cursor: 'pointer' }}>
        <DismissRegular fontSize={24} />
      </button>

      <div onClick={e => e.stopPropagation()} style={{ position: 'relative', maxWidth: '90vw', maxHeight: '80vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {item.file_type === 'image' && <img src={img(item.file_url, 1280)} alt={item.caption || 'Gallery item'} style={{ maxWidth: '100%', maxHeight: '80vh', objectFit: 'contain' }} />}
        {item.file_type === 'video' && <video src={item.file_url} controls style={{ maxWidth: '100%', maxHeight: '80vh' }} />}
        {item.file_type === 'pdf' && <iframe src={item.file_url} style={{ width: '80vw', height: '80vh', border: 'none', background: '#fff' }} title="PDF Document" />}
      </div>
      
      {item.caption && (
        <div style={{ color: '#fff', marginTop: '1rem', maxWidth: '800px', textAlign: 'center', padding: '0 1rem' }}>
          {item.caption}
        </div>
      )}

      {items.length > 1 && (
        <>
          {idx > 0 && (
            <button onClick={e => { e.stopPropagation(); setIdx(i => i - 1) }} style={{ position: 'absolute', left: 20, top: '50%', transform: 'translateY(-50%)', background: 'rgba(255,255,255,0.2)', border: 'none', color: '#fff', borderRadius: '50%', padding: 10, cursor: 'pointer' }}>
              <ChevronLeftRegular fontSize={28} />
            </button>
          )}
          {idx < items.length - 1 && (
            <button onClick={e => { e.stopPropagation(); setIdx(i => i + 1) }} style={{ position: 'absolute', right: 20, top: '50%', transform: 'translateY(-50%)', background: 'rgba(255,255,255,0.2)', border: 'none', color: '#fff', borderRadius: '50%', padding: 10, cursor: 'pointer' }}>
              <ChevronRightRegular fontSize={28} />
            </button>
          )}
        </>
      )}
    </div>
  )
}

export default function Gallery({ listingId, isOwner, session }) {
  const [posts, setPosts] = useState([])
  const [loading, setLoading] = useState(true)
  const [uploading, setUploading] = useState(false)
  const [showModal, setShowModal] = useState(false)
  
  const [selectedFile, setSelectedFile] = useState(null)
  const [caption, setCaption] = useState('')
  const [uploadError, setUploadError] = useState(null)
  
  const [likeData, setLikeData] = useState({}) // { postId: count }
  const [userLikes, setUserLikes] = useState(new Set()) // Set of postIds user liked
  const [lightboxIdx, setLightboxIdx] = useState(null)

  const counts = {
    image: posts.filter(p => p.file_type === 'image').length,
    video: posts.filter(p => p.file_type === 'video').length,
    pdf: posts.filter(p => p.file_type === 'pdf').length
  }

  const loadPosts = useCallback(async () => {
    if (!listingId) return
    try {
      const data = await getGalleryPosts(listingId)
      setPosts(data)
      
      const ids = data.map(p => p.id)
      const likes = await getLikeCounts(ids)
      setLikeData(likes)
      
      if (session?.user?.id) {
        const uLikes = await getUserLikes(session.user.id, ids)
        setUserLikes(uLikes)
      }
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }, [listingId, session])

  useEffect(() => {
    loadPosts() // eslint-disable-line react-hooks/set-state-in-effect -- state is set only after the request resolves
  }, [loadPosts])

  const handleFileSelect = (e) => {
    const file = e.target.files[0]
    if (!file) return
    
    const { valid, error } = validateGalleryFile(file, counts)
    if (!valid) {
      setUploadError(error)
      setSelectedFile(null)
      return
    }
    
    setUploadError(null)
    setSelectedFile(file)
  }

  const handleUpload = async () => {
    if (!selectedFile || !session?.user?.id) return
    setUploading(true)
    setUploadError(null)
    try {
      await uploadGalleryFile(listingId, session.user.id, selectedFile, caption)
      setShowModal(false)
      setSelectedFile(null)
      setCaption('')
      await loadPosts()
    } catch (err) {
      setUploadError(err.message)
    } finally {
      setUploading(false)
    }
  }

  const handleDelete = async (postId) => {
    if (!window.confirm('Are you sure you want to delete this item?')) return
    try {
      const success = await deleteGalleryPost(postId)
      if (success) {
        setPosts(posts.filter(p => p.id !== postId))
      }
    } catch (err) {
      console.error(err)
    }
  }

  const handleLike = async (e, postId) => {
    e.stopPropagation()
    if (!session?.user?.id) return toast('Sign in to like posts')
    
    // Optimistic update
    const isLiked = userLikes.has(postId)
    const newCount = (likeData[postId] || 0) + (isLiked ? -1 : 1)
    
    const newLikes = new Set(userLikes)
    if (isLiked) newLikes.delete(postId)
    else newLikes.add(postId)
    
    setUserLikes(newLikes)
    setLikeData({ ...likeData, [postId]: newCount })
    
    // Server sync
    try {
      const res = await toggleLike(postId, session.user.id)
      setLikeData(prev => ({ ...prev, [postId]: res.count }))
    } catch (err) {
      console.error(err)
      // Revert on error
      loadPosts()
    }
  }

  return (
    <div className="gal-container" style={{ margin: '2rem 0' }}>
      {/* Owner Bar */}
      {isOwner && (
        <div className="gal-owner-bar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', padding: '1rem', background: 'var(--surface)', borderRadius: '8px', border: '1px solid var(--border)' }}>
          <div className="gal-counts" style={{ display: 'flex', gap: '1rem', fontSize: '0.85rem', color: 'var(--text-sub)' }}>
 <span> {counts.image}/16 photos</span>
 <span> {counts.video}/2 videos</span>
 <span> {counts.pdf}/2 PDFs</span>
          </div>
          <button onClick={() => setShowModal(true)} className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <AddRegular fontSize={16} /> Add
          </button>
        </div>
      )}

      {/* Upload Modal */}
      {showModal && (
        <div className="gal-modal-overlay" style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <div className="gal-modal" style={{ background: 'var(--bg)', padding: '2rem', borderRadius: '12px', width: '100%', maxWidth: '400px' }}>
            <h3 style={{ marginTop: 0 }}>Add to Portfolio</h3>
            
            <input type="file" accept="image/*,video/*,application/pdf" onChange={handleFileSelect} style={{ marginBottom: '1rem', width: '100%' }} />
            
            {selectedFile && (
              <div style={{ marginBottom: '1rem', padding: '1rem', background: 'var(--surface)', borderRadius: '8px', textAlign: 'center' }}>
                {getFileCategory(selectedFile.type) === 'image' && <img src={URL.createObjectURL(selectedFile)} alt="Preview" style={{ maxHeight: 150, borderRadius: 4 }} />}
 {getFileCategory(selectedFile.type) === 'video' && <div> Video File Selected</div>}
 {getFileCategory(selectedFile.type) === 'pdf' && <div> PDF Document Selected</div>}
              </div>
            )}
            
            <textarea 
              placeholder="Caption (optional, max 300 chars)" 
              value={caption} 
              onChange={e => setCaption(e.target.value.slice(0, 300))}
              style={{ width: '100%', padding: '0.75rem', borderRadius: '8px', border: '1px solid var(--border)', marginBottom: '1rem', minHeight: '80px', background: 'var(--surface)', color: 'var(--text)' }}
            />
            
            {uploadError && <div style={{ color: '#ef4444', marginBottom: '1rem', fontSize: '0.875rem' }}>{uploadError}</div>}
            
            <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end' }}>
              <button onClick={() => { setShowModal(false); setSelectedFile(null); setCaption(''); setUploadError(null) }} className="btn" disabled={uploading}>Cancel</button>
              <button onClick={handleUpload} className="btn btn-primary" disabled={!selectedFile || uploading}>
                {uploading ? 'Uploading...' : 'Upload'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Grid */}
      {loading ? (
        <div style={{ padding: '2rem', textAlign: 'center', color: 'var(--text-sub)' }}>Loading gallery...</div>
      ) : posts.length === 0 ? (
        <div style={{ padding: '3rem 1rem', textAlign: 'center', background: 'var(--surface)', borderRadius: '12px', border: '1px dashed var(--border)', color: 'var(--text-sub)' }}>
          {isOwner ? 'Add your first portfolio photo to showcase your work' : 'No portfolio items yet'}
        </div>
      ) : (
        <div className="gal-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: '1rem' }}>
          {posts.map((post, i) => (
            <div key={post.id} className="gal-card" style={{ position: 'relative', borderRadius: '8px', overflow: 'hidden', aspectRatio: '1/1', background: 'var(--surface)', border: '1px solid var(--border)', cursor: 'pointer' }} onClick={() => setLightboxIdx(i)}>
              
              {post.file_type === 'image' && (
                <img src={img(post.file_url, 480)} alt={post.caption || ''} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              )}
              
              {post.file_type === 'video' && (
                <div style={{ width: '100%', height: '100%', background: '#101317', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <PlayRegular fontSize={40} color="#fff" />
                </div>
              )}
              
              {post.file_type === 'pdf' && (
                <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'var(--surface)', color: 'var(--text)' }}>
                  <DocumentPdfRegular fontSize={40} style={{ color: '#ef4444' }} />
                  <span style={{ fontSize: '0.75rem', marginTop: '0.5rem', padding: '0 0.5rem', textAlign: 'center', wordBreak: 'break-all' }}>Document</span>
                </div>
              )}

              {post.caption && (
                <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, padding: '1rem 0.5rem 0.5rem', background: 'linear-gradient(transparent, rgba(0,0,0,0.8))', color: '#fff', fontSize: '0.75rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {post.caption}
                </div>
              )}

              <button 
                onClick={(e) => handleLike(e, post.id)} 
                style={{ position: 'absolute', bottom: '0.5rem', right: '0.5rem', background: 'rgba(0,0,0,0.5)', border: 'none', borderRadius: '20px', padding: '4px 8px', display: 'flex', alignItems: 'center', gap: '4px', color: '#fff', cursor: 'pointer', zIndex: 2 }}
              >
                {userLikes.has(post.id) ? <Heart16Filled color="#ef4444" /> : <HeartRegular fontSize={16} />}
                <span style={{ fontSize: '0.75rem' }}>{likeData[post.id] || 0}</span>
              </button>

              {isOwner && (
                <button 
                  onClick={(e) => { e.stopPropagation(); handleDelete(post.id) }} 
                  style={{ position: 'absolute', top: '0.5rem', right: '0.5rem', background: 'rgba(239, 68, 68, 0.9)', border: 'none', borderRadius: '50%', width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', cursor: 'pointer', zIndex: 2 }}
                >
                  <DeleteRegular fontSize={14} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Lightbox */}
      {lightboxIdx !== null && (
        <FullscreenLightbox 
          items={posts} 
          startIndex={lightboxIdx} 
          onClose={() => setLightboxIdx(null)} 
        />
      )}
    </div>
  )
}
