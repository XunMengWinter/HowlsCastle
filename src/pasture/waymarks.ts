import * as T from 'three'
import { ground } from '../math'
import { crestTrail, brookTrail } from './range'

// Carved sheep silhouettes identify the turnoffs in the meadow.
// The arrow is a mesh aligned with the outgoing trail on both approaches.
export function waymarks(parent: T.Group) {
  const timber = new T.MeshLambertMaterial({ color: 0x6e4428 })
  const wood = new T.MeshLambertMaterial({ color: 0x9e5e32 })
  const metal = new T.MeshLambertMaterial({ color: 0x443534 })
  const ivory = new T.MeshLambertMaterial({ color: 0xffefc5 })
  const paint = new T.MeshLambertMaterial({ color: 0x347c72 })
  const cube = new T.BoxGeometry()
  const ball = new T.SphereGeometry(1, 10, 7)
  const bells = new T.CylinderGeometry(.17, .32, .44, 9)
  const glow = new T.MeshBasicMaterial()
  const panel = new T.BufferGeometry()
  const rim = [[-1.96,-.78], [1.27,-.78], [2.24,0], [1.27,.78], [-1.96,.78]]
  const vertices = [-.16,.16].flatMap(z => rim.flatMap(([x,y]) => [x,y,z]))
  const faces = [0,2,1, 0,3,2, 0,4,3, 5,6,7, 5,7,8, 5,8,9]
  for (let i = 0; i < 5; i++) {
    const next = (i + 1) % 5
    faces.push(i,next,next+5, i,next+5,i+5)
  }
  panel.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  panel.setIndex(faces)
  panel.computeVertexNormals()
  paint.flatShading = true
  for (const [x,z,to] of [[22,-4.3,crestTrail[1]], [8,-73,crestTrail[6]], [150,-66,brookTrail[4]]] as const) {
    const mark = new T.Group()
    mark.name = 'SheepTrailSign'
    mark.position.set(x, ground(x,z),z)
    mark.rotation.y = Math.atan2(z-to.z,to.x-x)
    parent.add(mark)
    function place(g: T.BufferGeometry, m: T.Material, x: number, y: number, z: number,
      w = 1, h = 1, d = 1) {
      const mesh = new T.Mesh(g,m)
      mesh.position.set(x,y,z)
      mesh.scale.set(w,h,d)
      mark.add(mesh)
    }
    place(cube,timber,0,2.37,0,.4,5.4,.42)
    place(cube,wood,0,5,0,.62,.2,.61)
    place(bells,glow,0,5.33,0)
    place(cube,metal,0,5.61,0,.54,.13,.51)
    place(panel,paint,0,3.87,0)
    for (const s of [-1,1]) {
      for (const x of [-1.12,-.42]) place(cube,metal,x,3.48,s*.19,.15,.42,.11)
      place(ball,ivory,-.8,3.94,s*.2,.88,.54,.21)
      place(ball,metal,.02,3.92,s*.23,.34,.37,.23)
      place(ball,ivory,-.023,4.25,s*.25,.32,.166,.22)
      for (const dir of [-1,1]) {
        const stripe = new T.Mesh(cube,ivory)
        stripe.position.set(1.29,3.87+dir*.198,s*.205)
        stripe.rotation.z = -.68*dir
        stripe.scale.set(.77,.17,.09)
        mark.add(stripe)
      }
    }
  }
  return (night: number) => glow.color.setRGB(.8+.75*night, .52+.42*night,.18)
}
