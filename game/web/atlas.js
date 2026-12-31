// Pictures of figures and icons. Loads the atlas made by `art/`.
async function openImage(base64, premultiplied) {
  const bytes = Uint8Array.from(atob(base64), (letter) => letter.charCodeAt(0))
  return createImageBitmap(new Blob([bytes], { type: 'image/webp' }), { premultiplyAlpha: premultiplied ? 'premultiply' : 'none', colorSpaceConversion: 'none' })
}

// Decodes once. The result survives a lost graphics context.
export async function loadAtlas(description, files, report = () => {}) {
  const colors = []
  const normals = []
  for (let page = 0; page < description.pages; page += 1) {
    colors.push(await openImage(files[`color-${page}`], true))
    normals.push(await openImage(files[`normal-${page}`], false))
    await report((page + 1) / description.pages)
  }
  const figures = []
  for (const [number, figure] of Object.entries(description.figures)) {
    figures[Number(number)] = { unit: figure.unit, directions: figure.directions, frames: figure.frames, attack: figure.attack ?? 0, steps: figure.frames + (figure.attack ?? 0), rects: Float32Array.from(figure.rects.flat()) }
  }
  const icons = []
  for (const [number, icon] of Object.entries(description.icons)) icons[Number(number)] = icon.rect
  return { size: description.pageSize, colors, normals, figures, icons }
}

export function uploadAtlas(gl, atlas) {
  const upload = (images, premultiplied) => {
    const texture = gl.createTexture()
    gl.bindTexture(gl.TEXTURE_2D_ARRAY, texture)
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 6, gl.RGBA8, atlas.size, atlas.size, images.length)
    images.forEach((image, page) => {
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, premultiplied)
      gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, page, image.width, image.height, 1, gl.RGBA, gl.UNSIGNED_BYTE, image)
    })
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false)
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY)
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    return texture
  }
  return { colors: upload(atlas.colors, true), normals: upload(atlas.normals, false) }
}
