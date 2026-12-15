
export default function TestImage() {
  return (
    <div>
        <img src="/shapes.jpg" className="block w-full h-auto"></img>
        <div className="border p-8 bg-blue-400 bg-cover bg-center bg-no-repeat"></div>
        <div className="border p-8 bg-[url('/shapes.jpg')] bg-cover bg-center bg-no-repeat"></div>
    </div>
  )
}