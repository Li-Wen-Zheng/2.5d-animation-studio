"""EP02 录音清单。运行 python voices.py 只补录缺失文件，混音可完全离线重做。"""
from pathlib import Path
import asyncio, sys

assets = Path(__file__).parent / 'assets'
voices = assets / 'voices'
# 文件、角色、起止帧、语速、原句。心声保持静口。
lines = [
    ('daughter01','crowd_3',121,136,-33,'爸？'),
    ('stop','guard_b',146,167,-10,'别过去！'),
    ('deny','guard_b',174,225,-3,'他连家里人都认不出来了！'),
    ('night','crowd_3',277,305,-6,'我爸下夜班，'),
    ('mom','crowd_3',309,343,-13,'怕吵醒我妈，'),
    ('door','crowd_3',346,380,-21,'就这么敲门。'),
    ('twice','crowd_3',530,559,-19,'我敲两下，'),
    ('then','crowd_3',565,599,-29,'他就会说……'),
    ('away','infected',752,801,-29,'离门，远点……'),
    ('safeGirlFull','crowd_3',828,863,-39,'别撞着了。'),
    ('safeDadFull','infected',828,865,-43,'别撞着了。'),
    ('who','hero',974,1007,-24,'谁教你们的？'),
    ('family','hero',1021,1092,-25,'说他们，认不出家里人？'),
    ('you','guard_a',1114,1124,-12,'你。'),
    ('yesterday','guard_a',1131,1164,-7,'昨天，就在这儿，'),
    ('taught','guard_a',1166,1198,-19,'你给我们上的课。'),
    ('first','inner',1203,1240,-17,'可第一声警报……'),
    ('today','inner',1245,1281,-19,'是今天才响的。')
]
cast = {
    'crowd_3': ('Xiaoxiao',13), 'guard_b': ('Yunjian',4),
    'guard_a': ('Yunyang',-9), 'infected': ('Yunxi',-19),
    'hero': ('Yunxi',0), 'inner': ('Yunxi',-2)
}

async def record():
    import edge_tts
    voices.mkdir(parents=True,exist_ok=True)
    limit=asyncio.Semaphore(3)
    async def take(name,who,start,end,rate,text):
        path=voices/(name+'.mp3')
        if name not in sys.argv[1:] and path.exists() and path.stat().st_size>800:
            return
        actor,pitch=cast[who]
        async with limit:
            for retry in range(3):
                try:
                    speech=edge_tts.Communicate(text,voice='zh-CN-'+actor+'Neural',pitch=f'{pitch:+}Hz',rate=f'{rate:+}%')
                    await speech.save(str(path))
                    print(name,path.stat().st_size,flush=True)
                    return
                except Exception:
                    if retry==2: raise
                    await asyncio.sleep(1+retry)
    await asyncio.gather(*(take(*line) for line in lines))

if __name__=='__main__':
    asyncio.run(record())
