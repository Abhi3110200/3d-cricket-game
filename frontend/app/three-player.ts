import {
  BufferAttribute, BufferGeometry, Color, DirectionalLight, DynamicDrawUsage,
  HemisphereLight, Mesh, MeshStandardMaterial, OrthographicCamera, Scene, WebGLRenderer,
} from 'three'
import {renderer, type Surface} from './mesh'
import {drawPlayer, type Pose} from './player-model'

// One WebGL context for the whole team. Each pose uses one indexed draw call.
function createStage() {
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('webgl2', {alpha:true, antialias:true})
  if (!context) return null
  const gpu = new WebGLRenderer({canvas, context, alpha:true, antialias:true})
  gpu.setSize(456,408,false)
  const camera = new OrthographicCamera(-152,152,258,-14,1,1000)
  camera.position.set(0,47.5,500)
  camera.lookAt(0,0,0)
  const scene = new Scene()
  const key = new DirectionalLight(0xfff5e8,2.5)
  key.position.set(-5,7,5)
  const rim = new DirectionalLight(0xabcfff,2)
  rim.position.set(4,4,-4)
  scene.add(key,rim,new HemisphereLight(0xeef5ff,0x8c98bc,1.45))

  const capacity = 16384
  const geometry = new BufferGeometry()
  function attribute(name:string) {
    const a = new BufferAttribute(new Float32Array(capacity*3),3).setUsage(DynamicDrawUsage)
    geometry.setAttribute(name,a)
    return a
  }
  const position = attribute('position'), normal = attribute('normal'), color = attribute('color')
  const index = new BufferAttribute(new Uint16Array(capacity*6),1).setUsage(DynamicDrawUsage)
  geometry.setIndex(index)
  const player = new Mesh(geometry,new MeshStandardMaterial({vertexColors:true,roughness:.52}))
  player.frustumCulled = false
  scene.add(player)

  let count = 0, length = 0
  const tint = new Color()
  let previous = -1
  const surface:Surface = {
    begin(){count = length = 0},
    vertex(p,n,hex){
      if (count >= capacity) throw new RangeError('Player vertex capacity exceeded')
      if (previous !== hex) {
        tint.setHex(hex)
        previous = hex
      }
      position.setXYZ(count,...p)
      normal.setXYZ(count,...n)
      color.setXYZ(count,tint.r,tint.g,tint.b)
      count++
    },
    ring(steps){
      const start = count - 2*steps
      for(let i=0;i<steps;i++){
        const a = start+i, b = start+(i+1)%steps
        index.setXYZ(length,a,a+steps,b)
        index.setXYZ(length+3,b,a+steps,b+steps)
        length += 6
      }
    },
  }
  const model = renderer(304,272,1,surface)
  return (pose:Pose) => {
    if(context.isContextLost()) return null
    drawPlayer(model,pose)
    geometry.setDrawRange(0,length)
    for(const a of [position,normal,color,index]){
      a.clearUpdateRanges()
      a.addUpdateRange(0,a===index?length:count*3)
      a.needsUpdate = true
    }
    gpu.render(scene,camera)
    return canvas
  }
}

let stage:ReturnType<typeof createStage>|undefined
export function renderThreePlayer(pose:Pose){
  if(stage===undefined) stage=createStage()
  return stage?.(pose)
}
