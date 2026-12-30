import Card from './Card';

export default function HeroArt(){
  return (
    <div className="hero-art" aria-hidden="true">
      <div className="hero-deck">
        <div className="floating-card fc1"><div className="hero-card-drift"><Card card={{id:'a',color:'blue',value:7}}/></div></div>
        <div className="floating-card fc2"><div className="hero-card-drift"><Card card={{id:'b',color:null,value:'draw4'}}/></div></div>
        <div className="floating-card fc3"><div className="hero-card-drift"><Card card={{id:'c',color:'red',value:'reverse'}}/></div></div>
      </div>
    </div>
  );
}
